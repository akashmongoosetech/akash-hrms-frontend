import { io, Socket } from 'socket.io-client';

const baseUrl =
  (import.meta as any).env.VITE_API_URL?.replace('/api', '') || 'http://localhost:5000';

let meetingSocket: Socket | null = null;
let mediasoupSocket: Socket | null = null;

export const createMeetingSocket = (
  meetingId: string,
  participantToken: string,
  participantId: string,
  transports: string[] = ['polling', 'websocket']
): Socket => {
  if (meetingSocket?.connected) {
    meetingSocket.disconnect();
  }
  console.info(`[meeting socket] connecting to ${baseUrl}/meeting via polling,websocket`);
  meetingSocket = io(`${baseUrl}/meeting`, {
    autoConnect: true,
    // Polling-first: the HTTP polling handshake completes anywhere REST
    // works; Engine.IO then upgrades to websocket when the network allows.
    // Starting with websocket can stall the handshake indefinitely in some
    // browser/network setups (observed: silent connect timeouts, no error).
    transports,
    reconnection: true,
    reconnectionAttempts: Infinity,
    reconnectionDelay: 1000,
    reconnectionDelayMax: 10000,
    timeout: 20000,
    auth: {
      meetingId,
      participantToken,
      participantId,
    },
  });
  meetingSocket.on('connect_error', (err) => {
    console.error('[meeting socket] connect_error:', err.message);
  });
  return meetingSocket;
};

export const createMediasoupSocket = (
  meetingId: string,
  participantToken: string,
  participantId: string,
  transports: string[] = ['polling', 'websocket']
): Socket => {
  if (mediasoupSocket?.connected) {
    mediasoupSocket.disconnect();
  }
  console.info(`[mediasoup socket] connecting to ${baseUrl}/mediasoup via ${transports.join(',')}`);
  mediasoupSocket = io(`${baseUrl}/mediasoup`, {
    autoConnect: true,
    transports,
    reconnection: true,
    reconnectionAttempts: Infinity,
    reconnectionDelay: 1000,
    reconnectionDelayMax: 10000,
    timeout: 20000,
    auth: {
      meetingId,
      participantToken,
      participantId,
    },
  });
  mediasoupSocket.on('connect_error', (err) => {
    console.error('[mediasoup socket] connect_error:', err.message);
  });
  return mediasoupSocket;
};

export const getMeetingSocket = (): Socket | null => meetingSocket;
export const getMediasoupSocket = (): Socket | null => mediasoupSocket;

export const disconnectMeetingSocket = () => {
  if (meetingSocket?.connected) {
    meetingSocket.disconnect();
    meetingSocket = null;
  }
};

export const disconnectMediasoupSocket = () => {
  if (mediasoupSocket?.connected) {
    mediasoupSocket.disconnect();
    mediasoupSocket = null;
  }
};

export const disconnectAllMeetingSockets = () => {
  disconnectMeetingSocket();
  disconnectMediasoupSocket();
};