/**
 * [INPUT]: 仅依赖 phaser 的类型（import type），依赖 react 的 useEffect/useLayoutEffect/useRef/RefObject，
 *          依赖 ./main 的 StartGame、./EventBus、./constants 的容器 id
 * [OUTPUT]: 对外提供 PhaserGame 组件与 PhaserGameRef 接口
 * [POS]: React 与 Phaser 的接缝。建/毁游戏实例，并订阅 CURRENT_SCENE_READY 把当前场景实例写进 ref——
 *        **React → Phaser 的全部调用都靠这个 ref**（不走 EventBus）。被 pages/Game.tsx 消费
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */
import type * as Phaser from 'phaser';
import { useEffect, useLayoutEffect, useRef, type RefObject } from 'react';
import { StartGame } from './main';
import { EventBus, EVENT_BUS } from './EventBus';
import { GAME_CONTAINER_ID } from './constants';

export interface PhaserGameRef {
  game: Phaser.Game | null;
  scene: Phaser.Scene | null;
}

interface PhaserGameProps {
  ref: RefObject<PhaserGameRef | null>;
  currentActiveScene?: (scene_instance: Phaser.Scene) => void;
}

export const PhaserGame = ({ currentActiveScene, ref }: PhaserGameProps) => {
  const game = useRef<Phaser.Game | null>(null);

  useLayoutEffect(() => {
    if (game.current === null) {
      game.current = StartGame(GAME_CONTAINER_ID);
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
  }, [ref]);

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
