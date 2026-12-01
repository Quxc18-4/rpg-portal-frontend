import { createBrowserRouter, RouterProvider } from 'react-router-dom';
import AppShell from '../layouts/AppShell';
import ProtectedRoute from '../layouts/ProtectedRoute';
import HomePage from '../pages/home/HomePage';
import LoginPage from '../pages/auth/LoginPage';
import AuctionMarketPage from '../pages/market/AuctionMarketPage';
import LicenseMarketPage from '../pages/market/LicenseMarketPage';
import NpcLookupPage from '../pages/market/NpcLookupPage';
import TradeHistoryPage from '../pages/market/TradeHistoryPage';
import GuildDirectoryPage from '../pages/guild/GuildDirectoryPage';
import GuildDetailPage from '../pages/guild/GuildDetailPage';
import PlayerHubPage from '../pages/player/PlayerHubPage';
import PublicProfilePage from '../pages/player/PublicProfilePage';
import OperatorOverviewPage from '../pages/operator/OperatorOverviewPage';
import OperatorShopOrdersPage from '../pages/operator/OperatorShopOrdersPage';
import EconomyAuditPage from '../pages/operator/EconomyAuditPage';
import PlayerInspectPage from '../pages/operator/PlayerInspectPage';
import WebshopPage from '../pages/shop/WebshopPage';
import WorldAtlasPage from '../pages/world/WorldAtlasPage';

const router = createBrowserRouter([
  {
    path: '/',
    element: <AppShell />,
    children: [
      { index: true, element: <HomePage /> },
      { path: 'login', element: <LoginPage /> },
      { path: 'market', element: <AuctionMarketPage /> },
      { path: 'market/licenses', element: <LicenseMarketPage /> },
      { path: 'market/npc-lookup', element: <NpcLookupPage /> },
      { path: 'guilds', element: <GuildDirectoryPage /> },
      {
        path: 'guilds/me',
        element: (
          <ProtectedRoute minRole="USER">
            <GuildDetailPage isMe />
          </ProtectedRoute>
        ),
      },
      { path: 'guilds/:id', element: <GuildDetailPage /> },
      {
        path: 'trades',
        element: (
          <ProtectedRoute minRole="USER">
            <TradeHistoryPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'dashboard',
        element: (
          <ProtectedRoute minRole="USER">
            <PlayerHubPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'players/:username',
        element: <PublicProfilePage />,
      },
      {
        path: 'operator',
        element: (
          <ProtectedRoute minRole="MODERATOR">
            <OperatorOverviewPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'operator/economy',
        element: (
          <ProtectedRoute minRole="MODERATOR">
            <EconomyAuditPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'operator/inspect',
        element: (
          <ProtectedRoute minRole="MODERATOR">
            <PlayerInspectPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'operator/players/:username',
        element: (
          <ProtectedRoute minRole="MODERATOR">
            <PlayerInspectPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'operator/shop-orders',
        element: (
          <ProtectedRoute minRole="ADMIN">
            <OperatorShopOrdersPage />
          </ProtectedRoute>
        ),
      },
      { path: 'shop', element: <WebshopPage /> },
      {
        path: 'world',
        element: (
          <ProtectedRoute minRole="USER">
            <WorldAtlasPage />
          </ProtectedRoute>
        ),
      },
    ],
  },
]);

export default function AppRouter() {
  return <RouterProvider router={router} />;
}