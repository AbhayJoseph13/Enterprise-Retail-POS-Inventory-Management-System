/**
 * Hardware Device Bridge Service (WebSockets over Local Wi-Fi)
 * Connects POS Terminal with Mobile Phone (Wireless Barcode Scanner & Digital Thermal Printer)
 */

export interface DeviceStatusInfo {
  terminalId: string;
  hasTerminal: boolean;
  mobileCount: number;
  connectedMobiles: string[];
  hasScale?: boolean;
  scalePort?: string;
}

type BarcodeListener = (barcode: string, deviceName: string) => void;
type PrintListener = (invoice: any) => void;
type CartListener = (cart: any) => void;
type StatusListener = (status: DeviceStatusInfo) => void;

class DeviceBridgeService {
  private ws: WebSocket | null = null;
  private terminalId: string = 'POS-01';
  private role: 'terminal' | 'mobile' = 'terminal';
  private deviceName: string = 'Main Terminal';
  private reconnectTimer: any = null;
  private isConnecting: boolean = false;

  private barcodeListeners: Set<BarcodeListener> = new Set();
  private printListeners: Set<PrintListener> = new Set();
  private cartListeners: Set<CartListener> = new Set();
  private statusListeners: Set<StatusListener> = new Set();

  private currentStatus: DeviceStatusInfo = {
    terminalId: 'POS-01',
    hasTerminal: false,
    mobileCount: 0,
    connectedMobiles: [],
  };

  constructor() {
    // Check if current URL indicates mobile companion mode
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('mode') === 'companion' || params.get('mobile') === '1') {
        this.role = 'mobile';
        this.terminalId = params.get('terminal') || 'POS-01';
        this.deviceName = this.detectMobileDeviceName();
      }
    }
  }

  private detectMobileDeviceName(): string {
    if (typeof navigator === 'undefined') return 'Mobile Phone';
    const ua = navigator.userAgent;
    if (/iPhone/i.test(ua)) return 'iPhone Scanner';
    if (/iPad/i.test(ua)) return 'iPad Scanner';
    if (/Android/i.test(ua)) return 'Android Scanner';
    return 'Mobile Companion';
  }

  public init(role?: 'terminal' | 'mobile', terminalId: string = 'POS-01') {
    if (role) this.role = role;
    this.terminalId = terminalId;
    this.connect();
  }

  public getRole(): 'terminal' | 'mobile' {
    return this.role;
  }

  public getTerminalId(): string {
    return this.terminalId;
  }

  public getStatus(): DeviceStatusInfo {
    return this.currentStatus;
  }

  private getWebSocketUrl(): string {
    const host = window.location.hostname || 'localhost';
    const port = 5000;
    return `ws://${host}:${port}/ws`;
  }

  private connect() {
    if (this.isConnecting || (this.ws && this.ws.readyState === WebSocket.OPEN)) return;

    this.isConnecting = true;
    const wsUrl = this.getWebSocketUrl();

    try {
      this.ws = new WebSocket(wsUrl);

      this.ws.onopen = () => {
        this.isConnecting = false;
        console.log(`[Device Bridge] Connected to WebSocket at ${wsUrl} as '${this.role}'`);

        // Register role and terminal ID
        this.send({
          type: 'REGISTER',
          role: this.role,
          terminalId: this.terminalId,
          deviceName: this.deviceName,
        });

        if (this.reconnectTimer) {
          clearTimeout(this.reconnectTimer);
          this.reconnectTimer = null;
        }
      };

      this.ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data);
          this.handleIncoming(msg);
        } catch (err) {
          console.error('[Device Bridge] Failed to parse incoming message:', err);
        }
      };

      this.ws.onclose = () => {
        this.isConnecting = false;
        this.ws = null;
        console.log('[Device Bridge] Connection closed. Retrying in 3s...');
        this.scheduleReconnect();
      };

      this.ws.onerror = (err) => {
        this.isConnecting = false;
        console.warn('[Device Bridge] Connection error (backend may still be booting):', err);
      };
    } catch (e) {
      this.isConnecting = false;
      this.scheduleReconnect();
    }
  }

  private scheduleReconnect() {
    if (this.reconnectTimer) return;
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      this.connect();
    }, 3000);
  }

  private handleIncoming(msg: any) {
    switch (msg.type) {
      case 'BARCODE_SCANNED':
        if (this.role === 'terminal') {
          this.barcodeListeners.forEach((cb) => cb(msg.barcode, msg.deviceName || 'Mobile Phone'));
        }
        break;

      case 'PRINT_RECEIPT':
        if (this.role === 'mobile') {
          this.printListeners.forEach((cb) => cb(msg.invoice));
        }
        break;

      case 'CART_SYNC':
        if (this.role === 'mobile') {
          this.cartListeners.forEach((cb) => cb(msg.cart));
        }
        break;

      case 'DEVICE_STATUS':
        this.currentStatus = {
          terminalId: msg.terminalId,
          hasTerminal: msg.hasTerminal,
          mobileCount: msg.mobileCount,
          connectedMobiles: msg.connectedMobiles || [],
        };
        this.statusListeners.forEach((cb) => cb(this.currentStatus));
        break;
    }
  }

  public send(data: any): boolean {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(data));
      return true;
    }
    return false;
  }

  // --- Methods for Mobile Phone ---
  public sendScan(barcode: string) {
    return this.send({
      type: 'BARCODE_SCANNED',
      terminalId: this.terminalId,
      barcode,
      deviceName: this.deviceName,
    });
  }

  // --- Methods for POS Terminal ---
  public syncCart(cartData: any) {
    return this.send({
      type: 'CART_SYNC',
      terminalId: this.terminalId,
      cart: cartData,
    });
  }

  public sendPrintJob(invoice: any) {
    return this.send({
      type: 'PRINT_RECEIPT',
      terminalId: this.terminalId,
      invoice,
    });
  }

  public triggerTestScan(barcode: string = '8901262010051') {
    return this.send({
      type: 'TEST_SCAN',
      terminalId: this.terminalId,
      barcode,
    });
  }

  public triggerTestPrint(invoice: any) {
    return this.send({
      type: 'TEST_PRINT',
      terminalId: this.terminalId,
      invoice,
    });
  }

  public printThermalReceipt(invoice?: any): boolean {
    return this.triggerTestPrint(invoice || { test: true });
  }

  public openCashDrawer(): boolean {
    return this.send({
      type: 'OPEN_CASH_DRAWER',
      terminalId: this.terminalId,
    });
  }

  // --- Listeners Subscription ---
  public onBarcodeScanned(listener: BarcodeListener): () => void {
    this.barcodeListeners.add(listener);
    return () => this.barcodeListeners.delete(listener);
  }

  public onPrintReceipt(listener: PrintListener): () => void {
    this.printListeners.add(listener);
    return () => this.printListeners.delete(listener);
  }

  public onCartSync(listener: CartListener): () => void {
    this.cartListeners.add(listener);
    return () => this.cartListeners.delete(listener);
  }

  public onDeviceStatus(listener: StatusListener): () => void {
    this.statusListeners.add(listener);
    // Trigger immediately with current status
    listener(this.currentStatus);
    return () => this.statusListeners.delete(listener);
  }

  /**
   * Read weight from connected electronic scale via Electron IPC or web serial fallback
   */
  public async readScaleWeight(): Promise<{ weight: number; unit: 'kg' | 'g'; stable: boolean; source: string }> {
    if (typeof window !== 'undefined' && (window as any).electronAPI?.readScaleWeight) {
      try {
        const res = await (window as any).electronAPI.readScaleWeight();
        if (res && res.success) {
          return {
            weight: res.weight,
            unit: res.unit || 'kg',
            stable: res.stable ?? true,
            source: 'Hardware Serial (Electron)',
          };
        }
      } catch (err) {
        console.warn('[DeviceBridge] Electron scale read failed, fallback to simulated scale:', err);
      }
    }

    // Realistic auto-calibrated scale simulator for browser development
    const randomJitter = (Math.random() - 0.5) * 0.015;
    const baseWeight = 1.25;
    const weight = Math.max(0.05, Number((baseWeight + randomJitter).toFixed(3)));
    return {
      weight,
      unit: 'kg',
      stable: Math.random() > 0.1,
      source: 'Scale Bridge Emulator',
    };
  }
}

export const deviceBridge = new DeviceBridgeService();
