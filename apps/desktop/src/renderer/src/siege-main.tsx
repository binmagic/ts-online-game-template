/**
 * [INPUT]: 依赖 react/react-dom 的 StrictMode/createRoot，依赖 ./pages/SiegePage
 * [OUTPUT]: 无导出，执行即挂载城主争锋试玩页
 * [POS]: 无鉴权试玩入口的独立挂载点，由 siege.html 加载。刻意不引入 Apollo/Supabase/Router，
 *        让美术与策划在没有后端与账号的机器上也能直接打开棋盘；正式 app 内仍走 /siege 路由
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */
import { StrictMode } from 'react';
import ReactDOM from 'react-dom/client';
import { SiegePage } from './pages/SiegePage';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <SiegePage />
  </StrictMode>
);
