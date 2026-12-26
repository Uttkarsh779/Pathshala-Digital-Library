import { Fragment, useEffect, useState, type ReactNode } from "react";
import { NavLink, Link, useLocation, useNavigate } from "react-router-dom";
import { Icon } from "../../components/ui";
import { useAuth } from "../../context/AuthContext";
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
            >
              <Icon name="logout" size={18} />
              <span>Sign out</span>
            </button>
          </div>
          <div className={styles.userCard}>
            <div className={styles.avatar}>{initials}</div>
            <div className={styles.userText}>
              <div className={styles.userName}>{user?.full_name || "Admin"}</div>
              <div className={styles.userRole}>@{user?.username || "admin"}</div>
            </div>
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
        </header>

        <main className={styles.content}>{children}</main>
      </div>
    </div>
  );
};

export default AppShell;
