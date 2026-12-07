/**
 * [INPUT]: 依赖 react 的 useRef，依赖 ../game/PhaserGame 与 PhaserGameRef
 * [OUTPUT]: 对外提供 SiegePage 组件
 * [POS]: 城主争锋的无鉴权试玩页。挂在公开路由 /siege 上，只挂 Phaser 容器，
 *        不经过 Layout / PrivateRoute；正式服可据此做小游戏试玩落地页，或在网关层加开关
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */
import { useEffect, useRef, useState } from 'react';
import { EventBus, EVENT_BUS } from '../game/EventBus';
import { PhaserGame, type PhaserGameRef } from '../game/PhaserGame';
import { StartSiegeGame } from '../game/main-siege';

export const SiegePage = () => {
  const phaserRef = useRef<PhaserGameRef | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    const onSettings = () => {
      setNotice('设置面板在正式客户端内可用');
      window.setTimeout(() => setNotice(null), 2600);
    };
    EventBus.on(EVENT_BUS.SETTINGS_OPEN, onSettings);
    return () => {
      EventBus.off(EVENT_BUS.SETTINGS_OPEN, onSettings);
    };
  }, []);

  return (
    <div className="siege-preview">
      <PhaserGame ref={phaserRef} startGame={StartSiegeGame} />
      {notice && (
        <div
          style={{
            position: 'fixed',
            left: '50%',
            top: 18,
            transform: 'translateX(-50%)',
            zIndex: 10,
            padding: '12px 22px',
            borderRadius: 8,
            background: 'rgba(18,20,26,0.94)',
            border: '1px solid rgba(242,193,78,0.55)',
            color: '#e8dcc0',
            fontFamily: '"PingFang SC", "Microsoft YaHei", sans-serif',
            fontSize: 14,
            pointerEvents: 'none',
          }}
        >
          {notice}
        </div>
      )}
    </div>
  );
};
