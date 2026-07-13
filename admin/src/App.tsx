import { useState, useEffect, useCallback } from "react";
import { NavLink, Navigate, Route, Routes, useNavigate } from "react-router-dom";
import { LayoutDashboard, Package, ShoppingCart, FolderTree, LogOut, Users, Settings as SettingsIcon, MessageCircle, Mail, Ticket } from "lucide-react";
import { useAuth } from "./auth";
import { InboxContext } from "./inbox-context";
import { unreadMessageCount } from "./lib/api";
import { supabase } from "./lib/supabase";
import { ThemeToggle } from "./theme";
import { Login } from "./pages/Login";
import { Dashboard } from "./pages/Dashboard";
import { Products } from "./pages/Products";
import { ProductEditor } from "./pages/ProductEditor";
import { Orders } from "./pages/Orders";
import { Customers } from "./pages/Customers";
import { Categories } from "./pages/Categories";
import { Settings } from "./pages/Settings";
import { Chatbot } from "./pages/Chatbot";
import { Inbox } from "./pages/Inbox";
import { Vouchers } from "./pages/Vouchers";

export function App() {
  const { loading, isAdmin } = useAuth();
  if (loading)
    return <div className="grid min-h-screen place-items-center text-slate-500">Loading…</div>;
  if (!isAdmin) return <Login />;
  return <Shell />;
}

function Shell() {
  const nav = useNavigate();
  const [unread, setUnread] = useState(0);
  const refreshUnread = useCallback(() => {
    unreadMessageCount().then(setUnread).catch(() => {});
  }, []);
  useEffect(() => {
    refreshUnread();
    const t = setInterval(refreshUnread, 20000);
    return () => clearInterval(t);
  }, [refreshUnread]);
  const base =
    "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-slate-600 hover:bg-emerald-50 hover:text-emerald-700";
  const cls = ({ isActive }: { isActive: boolean }) =>
    `${base} ${isActive ? "bg-emerald-600 text-white hover:bg-emerald-600 hover:text-white" : ""}`;
  return (
    <InboxContext.Provider value={{ unread, refreshUnread }}>
      <div className="min-h-screen">
      <aside className="fixed inset-y-0 left-0 w-60 border-r border-slate-200 bg-white p-5">
        <div className="flex items-center justify-between">
          <div className="text-lg font-extrabold">
            Trusted-<span className="text-emerald-600">pep</span>{" "}
            <span className="text-xs font-semibold text-slate-400">Admin</span>
          </div>
          <ThemeToggle />
        </div>
        <nav className="mt-8 flex flex-col gap-1">
          <NavLink to="/" end className={cls}>
            <LayoutDashboard size={18} />
            Dashboard
          </NavLink>
          <NavLink to="/products" className={cls}>
            <Package size={18} />
            Products
          </NavLink>
          <NavLink to="/orders" className={cls}>
            <ShoppingCart size={18} />
            Orders
          </NavLink>
          <NavLink to="/inbox" className={cls}>
            <Mail size={18} />
            Inbox
            {unread > 0 && (
              <span className="ml-auto rounded-full bg-red-500 px-2 py-0.5 text-xs font-bold text-white">
                {unread}
              </span>
            )}
          </NavLink>
          <NavLink to="/customers" className={cls}>
            <Users size={18} />
            Customers
          </NavLink>
          <NavLink to="/categories" className={cls}>
            <FolderTree size={18} />
            Categories
          </NavLink>
          <NavLink to="/vouchers" className={cls}>
            <Ticket size={18} />
            Vouchers
          </NavLink>
          <NavLink to="/settings" className={cls}>
            <SettingsIcon size={18} />
            Settings
          </NavLink>
          <NavLink to="/chatbot" className={cls}>
            <MessageCircle size={18} />
            Chatbot
          </NavLink>
          <button onClick={() => supabase.auth.signOut().then(() => nav("/"))} className={`${base} mt-4`}>
            <LogOut size={18} />
            Sign out
          </button>
        </nav>
      </aside>
      <main className="ml-60 p-8">
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/products" element={<Products />} />
          <Route path="/products/new" element={<ProductEditor />} />
          <Route path="/products/:id" element={<ProductEditor />} />
          <Route path="/orders" element={<Orders />} />
          <Route path="/inbox" element={<Inbox />} />
          <Route path="/customers" element={<Customers />} />
          <Route path="/categories" element={<Categories />} />
          <Route path="/vouchers" element={<Vouchers />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="/chatbot" element={<Chatbot />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
      </div>
    </InboxContext.Provider>
  );
}
