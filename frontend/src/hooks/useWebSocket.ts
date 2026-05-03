'use client';

import { useEffect, useRef, useCallback } from 'react';
import { getWebSocketClient } from '@/lib/websocket';
import { useWebSocketStore, useMarketStore, usePortfolioStore, useAlertStore } from '@/store';
import {
  WebSocketMessage,
  PriceUpdateMessage,
  OrderUpdateMessage,
  AlertMessage,
} from '@/types';

export function useWebSocket(autoConnect = true) {
  const wsClientRef = useRef(getWebSocketClient());
  const setConnected = useWebSocketStore((state) => state.setConnected);
  const setReconnecting = useWebSocketStore((state) => state.setReconnecting);
  const isConnected = useWebSocketStore((state) => state.isConnected);

  const addQuote = useMarketStore((state) => state.addQuote);
  const updateOrder = usePortfolioStore((state) => state.updateOrder);
  const updatePosition = usePortfolioStore((state) => state.updatePosition);
  const addAlert = useAlertStore((state) => state.addAlert);

  const handleMessage = useCallback(
    (message: WebSocketMessage) => {
      try {
        switch (message.type) {
          case 'PRICE_UPDATE': {
            const priceMsg = message as PriceUpdateMessage;
            addQuote(priceMsg.data.quote);
            break;
          }

          case 'ORDER_UPDATE': {
            const orderMsg = message as OrderUpdateMessage;
            updateOrder(orderMsg.data.order);
            break;
          }

          case 'POSITION_UPDATE':
            updatePosition(
              (message.data as Record<string, unknown>).position as Parameters<
                typeof updatePosition
              >[0]
            );
            break;

          case 'ALERT': {
            const alertMsg = message as AlertMessage;
            addAlert({
              id: alertMsg.data.id,
              type: alertMsg.data.level.toLowerCase() as 'success' | 'error' | 'warning' | 'info',
              message: alertMsg.data.message,
              timestamp: alertMsg.timestamp,
            });
            break;
          }

          case 'HEARTBEAT':
            break;

          default:
            console.log('Unknown message type:', message.type);
        }
      } catch (error) {
        console.error('Error handling WebSocket message:', error);
      }
    },
    [addQuote, updateOrder, updatePosition, addAlert]
  );

  const handleConnectionChange = useCallback(
    (connected: boolean) => {
      setConnected(connected);
      if (!connected) {
        setReconnecting(true);
      } else {
        setReconnecting(false);
      }
    },
    [setConnected, setReconnecting]
  );

  const connect = useCallback(async () => {
    try {
      const wsClient = wsClientRef.current;
      if (wsClient.isConnected()) {
        return;
      }

      await wsClient.connect();
      wsClient.onMessage(handleMessage);
      wsClient.onConnectionChange(handleConnectionChange);
    } catch (error) {
      console.error('Failed to connect WebSocket:', error);
      setReconnecting(true);
    }
  }, [handleMessage, handleConnectionChange, setReconnecting]);

  const disconnect = useCallback(() => {
    wsClientRef.current.disconnect();
  }, []);

  const subscribe = useCallback((channel: string) => {
    wsClientRef.current.subscribe(channel);
  }, []);

  const unsubscribe = useCallback((channel: string) => {
    wsClientRef.current.unsubscribe(channel);
  }, []);

  useEffect(() => {
    if (autoConnect) {
      connect();
    }

    return () => {
      disconnect();
    };
  }, [autoConnect, connect, disconnect]);

  return {
    isConnected,
    connect,
    disconnect,
    subscribe,
    unsubscribe,
    wsClient: wsClientRef.current,
  };
}
