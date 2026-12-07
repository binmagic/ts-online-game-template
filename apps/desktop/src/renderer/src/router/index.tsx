/**
 * [INPUT]: 依赖 react-router-dom 的 createBrowserRouter，依赖 @repo/client-auth/router 的 PrivateRoute/AUTH_ROUTES
 *          与六个认证表单，依赖 ./Layout、../pages 的 NotFound/Game/SiegePage、./constants 的 APP_ROUTES
 * [OUTPUT]: 对外提供 router 实例
 * [POS]: 渲染进程路由表。`/siege` 是无鉴权试玩入口，挂在 Layout 之外；其余业务路由在 Layout 与 PrivateRoute 下，
 *        认证流与游戏页面的保护边界都在这里收口
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */
import { createBrowserRouter } from 'react-router-dom';
import { PrivateRoute, AUTH_ROUTES } from '@repo/client-auth/router';
import { ForgotPasswordForm, LoginForm, ProfileCreateForm, SignupForm } from '@repo/client-auth/forms';
import { Layout } from './Layout';
import { NotFound } from '../pages/NotFound';
import { Game } from '../pages/Game';
import { SiegePage } from '../pages/SiegePage';
import { APP_ROUTES } from './constants';

export const router = createBrowserRouter([
  {
    /* 无鉴权试玩入口：城主争锋单机原型。正式上线时可在网关或 feature flag 收口 */
    path: APP_ROUTES.SIEGE,
    element: <SiegePage />,
  },
  {
    path: '/',
    element: <Layout />,
    children: [
      {
        path: AUTH_ROUTES.LOGIN,
        element: <LoginForm loginRedirectPath={APP_ROUTES.GAME} />,
      },
      {
        path: AUTH_ROUTES.SIGNUP,
        element: <SignupForm />,
      },
      {
        path: AUTH_ROUTES.FORGOT_PASSWORD,
        element: <ForgotPasswordForm />,
      },
      {
        path: '/',
        element: <PrivateRoute userNotAuthenticated={<NotFound />} />,
        children: [
          {
            path: AUTH_ROUTES.CREATE_PROFILE,
            element: <ProfileCreateForm />,
          },
          {
            path: APP_ROUTES.GAME,
            element: <Game />,
          },
        ],
      },
      {
        path: '*',
        element: <NotFound />,
      },
    ],
  },
]);
