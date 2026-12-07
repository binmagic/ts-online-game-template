/**
 * [INPUT]: 仅依赖 phaser 的类型（import type），依赖 react 的 useEffect/useLayoutEffect/useRef/RefObject，
 *          依赖调用方注入的 startGame、./EventBus、./constants 的容器 id
 * [OUTPUT]: 对外提供 PhaserGame 组件（startGame 注入）与 PhaserGameRef 接口
 * [POS]: React 与 Phaser 的接缝。建/毁游戏实例，并订阅 CURRENT_SCENE_READY 把当前场景实例写进 ref——
 *        **React → Phaser 的全部调用都靠这个 ref**（不走 EventBus）。被 pages/Game.tsx 消费
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */
import type * as Phaser from 'phaser';
import { useEffect, useLayoutEffect, useRef, type RefObject } from 'react';

import { EventBus, EVENT_BUS } from './EventBus';
import { GAME_CONTAINER_ID } from './constants';

export interface PhaserGameRef {
  game: Phaser.Game | null;
  scene: Phaser.Scene | null;
}

interface PhaserGameProps {
  ref: RefObject<PhaserGameRef | null>;
  currentActiveScene?: (scene_instance: Phaser.Scene) => void;
  /** 由调用方注入启动入口：完整客户端传 StartGame，试玩页传 StartSiegeGame */
  startGame: (parent: string) => Phaser.Game;
}

export const PhaserGame = ({ currentActiveScene, ref, startGame }: PhaserGameProps) => {
  const game = useRef<Phaser.Game | null>(null);

  useLayoutEffect(() => {
    if (game.current === null) {
      game.current = startGame(GAME_CONTAINER_ID);
      ref.current = { game: game.current, scene: null };
    }

    return () => {
      if (game.current) {
        game.current.destroy(true);
        if (game.current !== null) {
          game.current = null;
        }
      }
    };
  }, [ref, startGame]);

  useEffect(() => {
    EventBus.on(EVENT_BUS.CURRENT_SCENE_READY, (scene_instance: Phaser.Scene) => {
      if (currentActiveScene && typeof currentActiveScene === 'function') {
        currentActiveScene(scene_instance);
      }
      ref.current = { game: game.current, scene: scene_instance };
    });

    return () => {
      EventBus.removeListener(EVENT_BUS.CURRENT_SCENE_READY);
    };
  }, [currentActiveScene, ref]);

  return <div id={GAME_CONTAINER_ID}></div>;
};
