import { Fragment, useEffect, useState, type ReactNode } from "react";
import { NavLink, Link, useLocation, useNavigate } from "react-router-dom";
import { Icon } from "../../components/ui";
import { useAuth } from "../../context/AuthContext";
import { useTheme } from "../../context/ThemeContext";
import logoImg from "../../assets/logo.jpg";
import styles from "./AppShell.module.css";

interface NavItem {
  to: string;
  label: string;
  group?: string;
  icon: "dashboard" | "grid" | "users" | "wallet" | "fileText" | "badge" | "phone" | "settings";
}

const NAV_ITEMS: NavItem[] = [
  { to: "/", label: "Dashboard", icon: "dashboard" },
  { to: "/seats", label: "Seats & Shifts", group: "Library", icon: "grid" },
  { to: "/students", label: "Students", group: "Library", icon: "users" },
  { to: "/enquiries", label: "Enquiries", group: "Library", icon: "phone" },
  { to: "/payments", label: "Fee Payments", group: "Finance", icon: "wallet" },
  { to: "/expenses", label: "Expenses", group: "Finance", icon: "badge" },
  { to: "/reports", label: "Monthly Report", group: "Finance", icon: "fileText" },
  { to: "/settings", label: "Settings", group: "Admin", icon: "settings" },
];

const AppShell = ({ children }: { children: ReactNode }) => {
  const { user, settings, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  const libraryName = settings?.library_name || "The Paathshala Digital Library";
  const activeItem = NAV_ITEMS.find((item) =>
    item.to === "/" ? location.pathname === "/" : location.pathname.startsWith(item.to)
  );
  const activeTitle = activeItem?.label || libraryName;
  const initials = (user?.full_name || "A").charAt(0).toUpperCase();

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  return (
    <div className={styles.shell}>
      <aside className={`${styles.sidebar} ${mobileOpen ? styles.sidebarOpen : ""}`}>
        <Link to="/" className={styles.brand} onClick={() => setMobileOpen(false)}>
          <div className={`${styles.crest} ${styles.crestLogo}`}>
            <img src={logoImg} alt={libraryName} className={styles.crestImg} />
          </div>
          <div>
            <div className={styles.brandText}>{libraryName}</div>
            <div className={styles.brandSub}>Admin Control</div>
          </div>
        </Link>

        <nav className={styles.nav} aria-label="Main navigation">
          {NAV_ITEMS.map((item, i) => (
            <Fragment key={item.to}>
              {item.group && item.group !== NAV_ITEMS[i - 1]?.group && (
                <div className={styles.navGroup}>{item.group}</div>
              )}
              <NavLink
                to={item.to}
                end={item.to === "/"}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  `${styles.navLink} ${isActive ? styles.navLinkActive : ""}`
                }
              >
                <Icon name={item.icon} size={18} />
                {item.label}
              </NavLink>
            </Fragment>
          ))}
        </nav>

        <div className={styles.footer}>
          <div className={styles.footerActions}>
            <button
              type="button"
              className={`${styles.footerLink} ${styles.footerLinkDanger}`}
              onClick={handleLogout}
              title="Sign out"
              aria-label="Sign out"
              style={{ justifyContent: "center" }}
            >
              <Icon name="logout" size={18} />
            </button>
          </div>
          <div className={styles.userCard}>
            <div className={styles.avatar}>{initials}</div>
            <div className={styles.userText}>
              <div className={styles.userName}>{user?.full_name || "Admin"}</div>
              <div className={styles.userRole} title={user?.username || "admin"}>
                {user?.username?.includes("@") ? user.username : `@${user?.username || "admin"}`}
              </div>
            </div>
            <button
              type="button"
              className={styles.themeIconBtn}
              onClick={toggleTheme}
              title={theme === "light" ? "Switch to Dark Mode" : "Switch to Light Mode"}
              aria-label={theme === "light" ? "Switch to Dark Mode" : "Switch to Light Mode"}
            >
              {theme === "light" ? (
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
                </svg>
              ) : (
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="12" cy="12" r="5" />
                  <line x1="12" y1="1" x2="12" y2="3" />
                  <line x1="12" y1="21" x2="12" y2="23" />
                  <line x1="4.22" y1="4.22" x2="5.64" y2="5.64" />
                  <line x1="18.36" y1="18.36" x2="19.78" y2="19.78" />
                  <line x1="1" y1="12" x2="3" y2="12" />
                  <line x1="21" y1="12" x2="23" y2="12" />
                  <line x1="4.22" y1="19.78" x2="5.64" y2="18.36" />
                  <line x1="18.36" y1="5.64" x2="19.78" y2="4.22" />
                </svg>
              )}
            </button>
          </div>
        </div>
      </aside>

      {mobileOpen && (
        <div
          className={styles.overlayVisible}
          onClick={() => setMobileOpen(false)}
          aria-hidden="true"
        />
      )}

      <div className={styles.main}>
        <header className={styles.mobileHeader}>
          <button
            type="button"
            className={styles.menuButton}
            onClick={() => setMobileOpen(true)}
            aria-label="Open side menu"
          >
            <Icon name="menu" size={22} />
          </button>
          <Link to="/" className={styles.mobileBrand}>
            <div className={`${styles.mobileCrest} ${styles.crestLogo}`}>
              <img src={logoImg} alt={libraryName} className={styles.crestImg} />
            </div>
            <div className={styles.mobileBrandText}>{activeTitle}</div>
          </Link>
          <div className={styles.mobileHeaderEnd}>
            <button
              type="button"
              className={styles.themeIconBtn}
              onClick={toggleTheme}
              title={theme === "light" ? "Switch to Dark Mode" : "Switch to Light Mode"}
              aria-label={theme === "light" ? "Switch to Dark Mode" : "Switch to Light Mode"}
            >
              {theme === "light" ? (
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
                </svg>
              ) : (
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="12" cy="12" r="5" />
                  <line x1="12" y1="1" x2="12" y2="3" />
                  <line x1="12" y1="21" x2="12" y2="23" />
                  <line x1="4.22" y1="4.22" x2="5.64" y2="5.64" />
                  <line x1="18.36" y1="18.36" x2="19.78" y2="19.78" />
                  <line x1="1" y1="12" x2="3" y2="12" />
                  <line x1="21" y1="12" x2="23" y2="12" />
                  <line x1="4.22" y1="19.78" x2="5.64" y2="18.36" />
                  <line x1="18.36" y1="5.64" x2="19.78" y2="4.22" />
                </svg>
              )}
            </button>
          </div>
        </header>

        <main className={styles.content}>{children}</main>
      </div>
    </div>
  );
};

export default AppShell;
