import { Server as HttpServer } from 'http';
import { WebSocket, WebSocketServer } from 'ws';
import os from 'os';

export interface DeviceMessage {
  type:
    | 'REGISTER'
    | 'BARCODE_SCANNED'
    | 'CART_SYNC'
    | 'PRINT_RECEIPT'
    | 'DEVICE_STATUS'
    | 'PING'
    | 'PONG'
    | 'TEST_SCAN'
    | 'TEST_PRINT'
    | 'LIVE_SALE'
    | 'LIVE_STOCK_UPDATE'
    | 'LIVE_ANOMALY';
  role?: 'terminal' | 'mobile';
  terminalId?: string;
  deviceName?: string;
  barcode?: string;
  cart?: any;
  invoice?: any;
  payload?: any;
  timestamp?: string;
}

interface ConnectedClient {
  ws: WebSocket;
  role: 'terminal' | 'mobile';
  terminalId: string;
  deviceName: string;
  ip: string;
}

export function getLocalIpAddress(): string {
  const interfaces = os.networkInterfaces();
  for (const name of Object.keys(interfaces)) {
    for (const net of interfaces[name] || []) {
      if (net.family === 'IPv4' && !net.internal && !net.address.startsWith('169.254')) {
        return net.address;
      }
    }
  }
  return '127.0.0.1';
}

class DeviceGateway {
  private wss: WebSocketServer | null = null;
  private clients: Map<WebSocket, ConnectedClient> = new Map();

  public init(server: HttpServer): WebSocketServer {
    this.wss = new WebSocketServer({ server, path: '/ws' });

    this.wss.on('connection', (ws: WebSocket, req) => {
      const clientIp = req.socket.remoteAddress || 'unknown';
      console.log(`[Device Gateway] New WebSocket connection from ${clientIp}`);

      ws.on('message', (data: string) => {
        try {
          const message: DeviceMessage = JSON.parse(data.toString());
          this.handleMessage(ws, message, clientIp);
        } catch (err) {
          console.error('[Device Gateway] Failed to parse message:', err);
        }
      });

      ws.on('close', () => {
        const client = this.clients.get(ws);
        if (client) {
          console.log(`[Device Gateway] Client disconnected: ${client.deviceName} (${client.role})`);
          this.clients.delete(ws);
          this.broadcastDeviceStatus(client.terminalId);
        }
      });

      ws.on('error', (error) => {
        console.error('[Device Gateway] WebSocket error:', error);
      });
    });

    console.log(`[Device Gateway] Real-time Hardware Bridge listening on /ws`);
    return this.wss;
  }

  private handleMessage(ws: WebSocket, message: DeviceMessage, clientIp: string): void {
    const terminalId = message.terminalId || 'POS-01';

    switch (message.type) {
      case 'REGISTER': {
        const client: ConnectedClient = {
          ws,
          role: message.role || 'mobile',
          terminalId,
          deviceName: message.deviceName || (message.role === 'mobile' ? 'Mobile Companion' : 'POS Terminal'),
          ip: clientIp,
        };
        this.clients.set(ws, client);
        console.log(`[Device Gateway] Registered ${client.role}: '${client.deviceName}' for terminal '${terminalId}'`);

        // Acknowledge registration
        ws.send(
          JSON.stringify({
            type: 'REGISTERED',
            success: true,
            terminalId,
            role: client.role,
            timestamp: new Date().toISOString(),
          })
        );

        this.broadcastDeviceStatus(terminalId);
        break;
      }

      case 'BARCODE_SCANNED': {
        console.log(`[Device Gateway] 📷 Barcode scanned on mobile for ${terminalId}: ${message.barcode}`);
        // Forward to POS terminal(s) in this session
        this.broadcastToRole(terminalId, 'terminal', {
          type: 'BARCODE_SCANNED',
          barcode: message.barcode,
          deviceName: message.deviceName || 'Mobile Phone Scanner',
          timestamp: new Date().toISOString(),
        });
        break;
      }

      case 'CART_SYNC': {
        // Forward live cart from terminal to mobile phone(s) (customer display)
        this.broadcastToRole(terminalId, 'mobile', {
          type: 'CART_SYNC',
          cart: message.cart,
          timestamp: new Date().toISOString(),
        });
        break;
      }

      case 'PRINT_RECEIPT': {
        console.log(`[Device Gateway] 🖨 Print thermal receipt requested for ${terminalId}`);
        // Forward print job to mobile phone(s) (virtual thermal printer)
        this.broadcastToRole(terminalId, 'mobile', {
          type: 'PRINT_RECEIPT',
          invoice: message.invoice,
          timestamp: new Date().toISOString(),
        });
        break;
      }

      case 'TEST_SCAN': {
        // Simulate a scan for testing
        this.broadcastToRole(terminalId, 'terminal', {
          type: 'BARCODE_SCANNED',
          barcode: message.barcode || '8901262010051',
          deviceName: 'Virtual Test Scanner',
          timestamp: new Date().toISOString(),
        });
        break;
      }

      case 'TEST_PRINT': {
        this.broadcastToRole(terminalId, 'mobile', {
          type: 'PRINT_RECEIPT',
          invoice: message.invoice,
          timestamp: new Date().toISOString(),
        });
        break;
      }

      case 'PING': {
        ws.send(JSON.stringify({ type: 'PONG', timestamp: new Date().toISOString() }));
        break;
      }
    }
  }

  private broadcastToRole(terminalId: string, targetRole: 'terminal' | 'mobile', data: any): void {
    const payload = JSON.stringify(data);
    for (const [ws, client] of this.clients.entries()) {
      if (client.terminalId === terminalId && client.role === targetRole && ws.readyState === WebSocket.OPEN) {
        ws.send(payload);
      }
    }
  }

  private broadcastDeviceStatus(terminalId: string): void {
    const connectedMobiles: string[] = [];
    let hasTerminal = false;

    for (const client of this.clients.values()) {
      if (client.terminalId === terminalId) {
        if (client.role === 'mobile') connectedMobiles.push(client.deviceName);
        if (client.role === 'terminal') hasTerminal = true;
      }
    }

    const statusMessage = JSON.stringify({
      type: 'DEVICE_STATUS',
      terminalId,
      hasTerminal,
      mobileCount: connectedMobiles.length,
      connectedMobiles,
      timestamp: new Date().toISOString(),
    });

    for (const [ws, client] of this.clients.entries()) {
      if (client.terminalId === terminalId && ws.readyState === WebSocket.OPEN) {
        ws.send(statusMessage);
      }
    }
  }

  public getConnectedDevices(terminalId: string = 'POS-01') {
    const mobiles: { name: string; ip: string }[] = [];
    let terminalConnected = false;

    for (const client of this.clients.values()) {
      if (client.terminalId === terminalId) {
        if (client.role === 'mobile') {
          mobiles.push({ name: client.deviceName, ip: client.ip });
        } else if (client.role === 'terminal') {
          terminalConnected = true;
        }
      }
    }

    return {
      terminalConnected,
      mobileCount: mobiles.length,
      mobiles,
    };
  }

  public broadcastLiveEvent(type: 'LIVE_SALE' | 'LIVE_STOCK_UPDATE' | 'LIVE_ANOMALY', payload: any) {
    const msg = JSON.stringify({
      type,
      payload,
      timestamp: new Date().toISOString(),
    });
    for (const ws of this.clients.keys()) {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(msg);
      }
    }
  }
}

export const deviceGateway = new DeviceGateway();
