import { useState, useEffect, useCallback, useRef } from 'react';
import { Device } from 'mediasoup-client';
import { Socket } from 'socket.io-client';
import { IceServersConfig } from '../types/meeting';

type Transport = ReturnType<Device['createSendTransport']>;
type Producer = Awaited<ReturnType<Transport['produce']>>;
type Consumer = Awaited<ReturnType<Transport['consume']>>;

interface UseMediasoupOptions {
  meetingId: string;
  participantToken: string;
  participantId?: string;
  iceServers: IceServersConfig;
  socket: Socket | null;
  onConsumer?: (producerId: string, consumer: Consumer, participantId?: string, kind?: string, appData?: any) => void;
}

interface UseMediasoupReturn {
  device: Device | null;
  producerTransport: Transport | null;
  consumerTransports: Map<string, Transport>;
  producers: Map<string, Producer>;
  consumers: Map<string, Consumer>;
  connectionState: 'new' | 'connecting' | 'connected' | 'disconnected' | 'failed';
  joinRoom: () => Promise<void>;
  leaveRoom: () => Promise<void>;
  produce: (stream: MediaStream, kind: 'audio' | 'video' | 'screen' | 'screenAudio') => Promise<Producer | null>;
  consume: (producerId: string, participantId?: string, appData?: any) => Promise<Consumer | null>;
  closeProducer: (kind: 'audio' | 'video' | 'screen' | 'screenAudio') => Promise<void>;
  toggleProducer: (kind: 'audio' | 'video' | 'screen' | 'screenAudio', enabled: boolean) => Promise<void>;
  getDevice: () => Device | null;
  isProducerTransportReady: () => boolean;
}

export const useMediasoup = ({
  meetingId,
  participantId,
  iceServers,
  socket,
  onConsumer,
}: UseMediasoupOptions): UseMediasoupReturn => {
  const [device, setDevice] = useState<Device | null>(null);
  const [producerTransport, setProducerTransport] = useState<Transport | null>(null);
  const [consumerTransports, setConsumerTransports] = useState<Map<string, Transport>>(new Map());
  const [producers, setProducers] = useState<Map<string, Producer>>(new Map());
  const [consumers, setConsumers] = useState<Map<string, Consumer>>(new Map());
  const [connectionState, setConnectionState] = useState<'new' | 'connecting' | 'connected' | 'disconnected' | 'failed'>('new');

  const socketRef = useRef<Socket | null>(null);
  const deviceRef = useRef<Device | null>(null);
  const producerTransportRef = useRef<Transport | null>(null);
  const consumerTransportsRef = useRef<Map<string, Transport>>(new Map());
  const producersRef = useRef<Map<string, Producer>>(new Map());
  const consumersRef = useRef<Map<string, Consumer>>(new Map());
  const joiningRef = useRef(false);
  const joiningPromiseRef = useRef<Promise<void> | null>(null);
  const registeredSocketRef = useRef<Socket | null>(null);
  const onConsumerRef = useRef(onConsumer);
  onConsumerRef.current = onConsumer;

  const lastConnectErrorRef = useRef<string | null>(null);

  // On transport disconnect the server cleans up this participant's
  // producers/consumers, so local transports are dead: reset everything so
  // the next joinRoom() rebuilds device + transports from scratch.
  useEffect(() => {
    if (!socket) return;
    const onDisconnect = () => {
      producersRef.current.forEach(p => { try { p.close(); } catch { /* noop */ } });
      producersRef.current.clear();
      setProducers(new Map());
      consumersRef.current.forEach(c => { try { c.close(); } catch { /* noop */ } });
      consumersRef.current.clear();
      setConsumers(new Map());
      if (producerTransportRef.current) {
        try { producerTransportRef.current.close(); } catch { /* noop */ }
        producerTransportRef.current = null;
        setProducerTransport(null);
      }
      consumerTransportsRef.current.forEach(t => { try { t.close(); } catch { /* noop */ } });
      consumerTransportsRef.current.clear();
      setConsumerTransports(new Map());
      deviceRef.current = null;
      setDevice(null);
      joiningPromiseRef.current = null;
      joiningRef.current = false;
      setConnectionState('disconnected');
    };
    socket.on('disconnect', onDisconnect);
    return () => { socket.off('disconnect', onDisconnect); };
  }, [socket]);

  useEffect(() => {
    socketRef.current = socket;
    if (!socket) return;
    // Persistent capture: the socket is created during render, so an early
    // connect_error can fire before joinRoom attaches its own listeners.
    const onConnectError = (err: any) => {
      lastConnectErrorRef.current = err?.message || 'unknown connection error';
    };
    const onConnect = () => {
      lastConnectErrorRef.current = null;
    };
    socket.on('connect_error', onConnectError);
    socket.on('connect', onConnect);
    return () => {
      socket.off('connect_error', onConnectError);
      socket.off('connect', onConnect);
    };
  }, [socket]);

  const waitForConnect = useCallback((sock: Socket) => new Promise<void>((resolve, reject) => {
    if (sock.connected) {
      resolve();
      return;
    }
    if (lastConnectErrorRef.current) {
      reject(new Error(`Media connection rejected: ${lastConnectErrorRef.current}`));
      return;
    }
    const timer = setTimeout(() => {
      cleanup();
      reject(new Error(`Timed out connecting to media server (socket state: ${sock.connected ? 'connected' : 'disconnected'})`));
    }, 8000);
    const cleanup = () => {
      clearTimeout(timer);
      sock.off('connect', onConnect);
      sock.off('connect_error', onError);
    };
    const onConnect = () => { cleanup(); resolve(); };
    const onError = (err: any) => { cleanup(); reject(new Error(`Media connection rejected: ${err?.message || 'unknown error'}`)); };
    sock.on('connect', onConnect);
    sock.on('connect_error', onError);
  }), []);

  const emitWithAck = useCallback((event: string, payload: any): Promise<any> => {
    const sock = socketRef.current;
    if (!sock) return Promise.reject(new Error('Media socket not connected'));
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error(`Timed out waiting for ${event}`)), 10000);
      sock.emit(event, payload, (response: any) => {
        clearTimeout(timer);
        if (response?.error) reject(new Error(response.error));
        else resolve(response || {});
      });
    });
  }, []);

  const consume = useCallback(async (producerId: string, producerParticipantId?: string, producerAppData?: any): Promise<Consumer | null> => {
    const transport = consumerTransportsRef.current.values().next().value as Transport | undefined;
    if (!transport) throw new Error('No consumer transport available');
    if (!deviceRef.current) throw new Error('Mediasoup device not ready');

    const params = await emitWithAck('mediasoup:consume', {
      transportId: transport.id,
      producerId,
      rtpCapabilities: deviceRef.current.rtpCapabilities,
    });

    const consumer = await transport.consume({
      id: params.id,
      producerId: params.producerId,
      kind: params.kind,
      rtpParameters: params.rtpParameters,
    });

    consumersRef.current.set(consumer.id, consumer);
    setConsumers(new Map(consumersRef.current));

    consumer.on('transportclose', () => {
      consumersRef.current.delete(consumer.id);
      setConsumers(new Map(consumersRef.current));
    });

    // Resume the consumer BEFORE notifying onConsumer so the track is
    // already unmuted when it is attached to a <video> element. Without
    // this, the remote participant's video appears black because the
    // consumer starts paused and resume() races with track attachment.
    try {
      await emitWithAck('mediasoup:resumeConsumer', { consumerId: consumer.id });
    } catch {
      // Older servers may not require the explicit resume round-trip.
    }
    await consumer.resume();
    consumer.track.enabled = true;

    console.info(`[mediasoup] consumed producer ${producerId} from participant ${producerParticipantId} kind=${params.kind} appKind=${producerAppData?.kind || 'camera'} trackMuted=${consumer.track.muted}`);
    onConsumerRef.current?.(producerId, consumer, producerParticipantId, params.kind, producerAppData);

    return consumer;
  }, [emitWithAck]);

  const joinRoom = useCallback((): Promise<void> => {
    if (deviceRef.current) return Promise.resolve();
    if (joiningPromiseRef.current) return joiningPromiseRef.current;
    joiningRef.current = true;
    setConnectionState('connecting');
    const promise = (async () => {

    try {
      const sock = socketRef.current;
      if (!sock) throw new Error('Media socket not connected');
      socketRef.current = sock;
      await waitForConnect(sock);

      const capsResponse = await emitWithAck('mediasoup:getRouterRtpCapabilities', { meetingId });
      const newDevice = new Device();
      await newDevice.load({ routerRtpCapabilities: capsResponse.rtpCapabilities });
      deviceRef.current = newDevice;
      setDevice(newDevice);

      const producerTransportData = await emitWithAck('mediasoup:createProducerTransport', { meetingId });
      const newProducerTransport = newDevice.createSendTransport({
        id: producerTransportData.id,
        iceParameters: producerTransportData.iceParameters,
        iceCandidates: producerTransportData.iceCandidates,
        dtlsParameters: producerTransportData.dtlsParameters,
        iceServers: iceServers?.iceServers?.length ? iceServers.iceServers : [{ urls: 'stun:stun.l.google.com:19302' }],
      });

      newProducerTransport.on('connect', async ({ dtlsParameters }, callback, errback) => {
        try {
          await emitWithAck('mediasoup:connectProducerTransport', {
            meetingId,
            transportId: producerTransportData.id,
            dtlsParameters,
          });
          callback();
        } catch (error) {
          errback(error as Error);
        }
      });

      newProducerTransport.on('produce', async ({ kind, rtpParameters, appData }, callback, errback) => {
        try {
          const response = await emitWithAck('mediasoup:produce', {
            meetingId,
            transportId: producerTransportData.id,
            kind,
            rtpParameters,
            appData,
          });
          callback({ id: response.producerId });
        } catch (error) {
          errback(error as Error);
        }
      });

      newProducerTransport.on('connectionstatechange', () => {
        if (newProducerTransport.connectionState === 'connected') setConnectionState('connected');
        else if (newProducerTransport.connectionState === 'failed') setConnectionState('failed');
      });

      producerTransportRef.current = newProducerTransport;
      setProducerTransport(newProducerTransport);

      const consumerTransportData = await emitWithAck('mediasoup:createConsumerTransport', { meetingId });
      const newConsumerTransport = newDevice.createRecvTransport({
        id: consumerTransportData.id,
        iceParameters: consumerTransportData.iceParameters,
        iceCandidates: consumerTransportData.iceCandidates,
        dtlsParameters: consumerTransportData.dtlsParameters,
        iceServers: iceServers?.iceServers?.length ? iceServers.iceServers : [{ urls: 'stun:stun.l.google.com:19302' }],
      });

      newConsumerTransport.on('connect', async ({ dtlsParameters }, callback, errback) => {
        try {
          await emitWithAck('mediasoup:connectConsumerTransport', {
            meetingId,
            transportId: consumerTransportData.id,
            dtlsParameters,
          });
          callback();
        } catch (error) {
          errback(error as Error);
        }
      });

      consumerTransportsRef.current.set(consumerTransportData.id, newConsumerTransport);
      setConsumerTransports(new Map(consumerTransportsRef.current));

      const existing = await emitWithAck('mediasoup:getProducers', { meetingId });
      for (const producerInfo of existing.producers || []) {
        if (producerInfo.participantId && participantId && producerInfo.participantId === participantId) continue;
        try {
          await consume(producerInfo.id, producerInfo.participantId, producerInfo.appData);
        } catch (err) {
          console.error('Failed to consume existing producer:', err);
        }
      }

      if (registeredSocketRef.current !== sock) {
        registeredSocketRef.current = sock;
        sock.on('mediasoup:newProducer', async (data: any) => {
        console.info(`[mediasoup] newProducer ${data.producerId} from ${data.participantId} appKind=${data.appData?.kind || 'camera'}`);
        if (data.participantId && participantId && data.participantId === participantId) return;
        try {
          await consume(data.producerId, data.participantId, data.appData);
        } catch (err) {
          console.error('Failed to consume new producer:', err);
        }
      });

      sock.on('mediasoup:producerClosed', (data: any) => {
        for (const [consumerId, consumer] of consumersRef.current) {
          if ((consumer as any).producerId === data.producerId) {
            consumer.close();
            consumersRef.current.delete(consumerId);
          }
        }
        setConsumers(new Map(consumersRef.current));
      });
      }

      setConnectionState('connected');
    } catch (error) {
      console.error('Error joining mediasoup room:', error);
      setConnectionState('failed');
      throw error;
    } finally {
      joiningRef.current = false;
      joiningPromiseRef.current = null;
    }
    })();
    joiningPromiseRef.current = promise;
    return promise;
  }, [meetingId, iceServers, participantId, emitWithAck, consume, waitForConnect]);

  const leaveRoom = useCallback(async () => {
    for (const producer of producersRef.current.values()) {
      try { producer.close(); } catch { /* noop */ }
    }
    producersRef.current.clear();
    setProducers(new Map());

    for (const consumer of consumersRef.current.values()) {
      try { consumer.close(); } catch { /* noop */ }
    }
    consumersRef.current.clear();
    setConsumers(new Map());

    if (producerTransportRef.current) {
      try { producerTransportRef.current.close(); } catch { /* noop */ }
      producerTransportRef.current = null;
      setProducerTransport(null);
    }
    for (const transport of consumerTransportsRef.current.values()) {
      try { transport.close(); } catch { /* noop */ }
    }
    consumerTransportsRef.current.clear();
    setConsumerTransports(new Map());

    deviceRef.current = null;
    setDevice(null);
    setConnectionState('new');

    socketRef.current?.emit('mediasoup:leave', { meetingId }, () => {});
  }, [meetingId]);

  const closeProducer = useCallback(async (kind: 'audio' | 'video' | 'screen' | 'screenAudio') => {
    const producer = producersRef.current.get(kind);
    if (!producer) return;
    socketRef.current?.emit('mediasoup:closeProducer', { meetingId, producerId: producer.id }, () => {});
    try { producer.close(); } catch { /* noop */ }
    producersRef.current.delete(kind);
    setProducers(new Map(producersRef.current));
  }, [meetingId]);

  const produce = useCallback(async (stream: MediaStream, kind: 'audio' | 'video' | 'screen' | 'screenAudio'): Promise<Producer | null> => {
    if (!producerTransportRef.current) {
      throw new Error('Producer transport not ready');
    }

    const track = kind === 'screen'
      ? stream.getVideoTracks()[0]
      : kind === 'screenAudio'
        ? stream.getAudioTracks()[0]
        : stream.getTracks().find(t => t.kind === kind);
    if (!track) {
      throw new Error(`No ${kind} track found in stream`);
    }

    const existing = producersRef.current.get(kind);
    if (existing) {
      try { existing.close(); } catch { /* noop */ }
      producersRef.current.delete(kind);
    }

    const producer = await producerTransportRef.current.produce({
      track,
      appData: { kind: kind === 'screenAudio' ? 'screen' : kind },
    });

    producer.on('trackended', () => {
      console.log(`${kind} track ended`);
      closeProducer(kind);
    });
    producer.on('transportclose', () => {
      console.log(`${kind} transport closed`);
      closeProducer(kind);
    });

    producersRef.current.set(kind, producer);
    setProducers(new Map(producersRef.current));
    return producer;
  }, [closeProducer]);

  const toggleProducer = useCallback(async (kind: 'audio' | 'video' | 'screen' | 'screenAudio', enabled: boolean) => {
    const producer = producersRef.current.get(kind);
    if (!producer) return;
    try {
      // mediasoup-client producers have no enable/disable API; control the
      // underlying track instead (the server mirrors this state).
      if (producer.track) producer.track.enabled = enabled;
      socketRef.current?.emit('mediasoup:toggleProducer', {
        meetingId,
        producerId: producer.id,
        enabled,
      }, () => {});
    } catch (error) {
      console.error(`Error toggling ${kind} producer:`, error);
    }
  }, [meetingId]);

  const getDevice = useCallback(() => deviceRef.current, []);

  const isProducerTransportReady = useCallback(() => !!producerTransportRef.current, []);

  return {
    device,
    producerTransport,
    consumerTransports,
    producers,
    consumers,
    connectionState,
    joinRoom,
    leaveRoom,
    produce,
    consume,
    closeProducer,
    toggleProducer,
    getDevice,
    isProducerTransportReady,
  };
};
