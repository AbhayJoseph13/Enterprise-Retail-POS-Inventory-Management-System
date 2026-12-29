import { Router, Request, Response } from 'express';
import { deviceGateway, getLocalIpAddress } from '../websocket/deviceGateway.js';

const router = Router();

router.get('/network-info', (req: Request, res: Response) => {
  const localIp = getLocalIpAddress();
  const serverPort = process.env.PORT || 5000;
  const frontendPort = 5173;
  const terminalId = (req.query.terminalId as string) || 'POS-01';

  const companionUrl = `http://${localIp}:${frontendPort}/?mode=companion&terminal=${terminalId}`;
  const wsUrl = `ws://${localIp}:${serverPort}/ws`;
  const devices = deviceGateway.getConnectedDevices(terminalId);

  res.json({
    success: true,
    data: {
      localIp,
      serverPort,
      frontendPort,
      terminalId,
      companionUrl,
      wsUrl,
      connectedMobiles: devices.mobiles,
      mobileCount: devices.mobileCount,
      terminalConnected: devices.terminalConnected,
    },
  });
});

export default router;
