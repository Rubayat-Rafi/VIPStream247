import { createBrowserRouter } from "react-router";
import DashboardLayout from "../layout/DashboardLayout";
import MainLayout from "../layout/MainLayout";
import AccountPage from "../pages/Account/AccountPage";
import AuthPage from "../pages/Auth/AuthPage";
import CategoryPage from "../pages/Category/CategoryPage";
import CategoriesPage from "../pages/Dashboard/CategoriesPage";
import ChannelsPage from "../pages/Channels/ChannelsPage";
import LeaguesPage from "../pages/Dashboard/LeaguesPage";
import MatchesPage from "../pages/Dashboard/MatchesPage";
import OverviewPage from "../pages/Dashboard/OverviewPage";
import PricingManagePage from "../pages/Dashboard/PricingManagePage";
import SettingsPage from "../pages/Dashboard/SettingsPage";
import StreamsPage from "../pages/Dashboard/StreamsPage";
import UsersPage from "../pages/Dashboard/UsersPage";
import Home from "../pages/Home/Home";
import InfoPage from "../pages/Info/InfoPage";
import MatchPage from "../pages/Match/MatchPage";
import NotFoundPage from "../pages/NotFound/NotFoundPage";
import PricingPage from "../pages/Pricing/PricingPage";

const router = createBrowserRouter([
  {
    path: "/",
    element: <MainLayout />,
    children: [
      { index: true, element: <Home /> },
      { path: "cate/:sport", element: <CategoryPage /> },
      { path: "cate/:sport/:leagueSlug", element: <CategoryPage /> },
      { path: "match/:slug", element: <MatchPage /> },
      { path: "price", element: <PricingPage /> },
      { path: "channels", element: <ChannelsPage /> },
      { path: "account", element: <AccountPage /> },
      { path: "auth/login", element: <AuthPage mode="login" /> },
      { path: "auth/register", element: <AuthPage mode="register" /> },
      { path: "auth/forgot", element: <AuthPage mode="forgot" /> },
      { path: "auth/reset", element: <AuthPage mode="reset" /> },
      { path: "why-us", element: <InfoPage pageKey="why-us" /> },
      { path: "about-us", element: <InfoPage pageKey="about-us" /> },
      { path: "faq", element: <InfoPage pageKey="faq" /> },
      { path: "privacy-policy", element: <InfoPage pageKey="privacy-policy" /> },
      { path: "refund-policy", element: <InfoPage pageKey="refund-policy" /> },
      { path: "*", element: <NotFoundPage /> },
    ],
  },
  {
    path: "/dashboard",
    element: <DashboardLayout />,
    children: [
      { index: true, element: <OverviewPage /> },
      { path: "matches", element: <MatchesPage /> },
      { path: "categories", element: <CategoriesPage /> },
      { path: "leagues", element: <LeaguesPage /> },
      { path: "streams", element: <StreamsPage /> },
      { path: "pricing", element: <PricingManagePage /> },
      { path: "users", element: <UsersPage /> },
      { path: "settings", element: <SettingsPage /> },
    ],
  },
]);

export default router;
