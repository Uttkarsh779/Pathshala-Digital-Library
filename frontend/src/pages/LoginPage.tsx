import { useEffect, useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import { warmUpBackend } from "../api/client";
import { Button, Card, Input, Modal } from "../components/ui";
import { useAuth } from "../context/AuthContext";
import { useTheme } from "../context/ThemeContext";
import logoImg from "../assets/logo.jpg";
import styles from "./LoginPage.module.css";

const LoginPage = () => {
  const { login } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [supportOpen, setSupportOpen] = useState(false);

  useEffect(() => {
    warmUpBackend();
  }, []);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await login(username, password);
      toast.success("Welcome back!");
      navigate("/");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Login failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className={styles.page}>
      <div className={styles.themeBtnWrap}>
        <button
          type="button"
          className={styles.themeBtn}
          onClick={toggleTheme}
          title={theme === "light" ? "Switch to Dark Mode" : "Switch to Light Mode"}
          aria-label={theme === "light" ? "Switch to Dark Mode" : "Switch to Light Mode"}
        >
          {theme === "light" ? (
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
            </svg>
          ) : (
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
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

      <div className={styles.container}>
        <Card>
          <div className={styles.brandHeader}>
            <img
              src={logoImg}
              alt="The Paathshala Digital Library"
              className={styles.logo}
            />
            <div>
              <div className={styles.title}>The Paathshala Digital Library</div>
              <div className={styles.subtitle}>Admin Control Panel</div>
            </div>
          </div>

          <form onSubmit={handleSubmit} className={styles.form}>
            <Input
              label="Username / Email"
              name="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Enter admin email or username"
              required
              autoFocus
            />
            <Input
              label="Password"
              name="password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter password"
              required
            />
            <Button type="submit" fullWidth isLoading={loading}>
              Sign In
            </Button>
          </form>
        </Card>

        <div className={styles.footerNote}>
          Keorhi, Kudra Parsathua Road 821108, Kaimur
        </div>
      </div>

      <div className={styles.supportCorner}>
        <span>Facing an issue?</span>
        <button
          type="button"
          className={styles.supportLink}
          onClick={() => setSupportOpen(true)}
        >
          Contact Developer
        </button>
      </div>

      {supportOpen && (
        <Modal title="Support & Developer Contact" onClose={() => setSupportOpen(false)} size="sm">
          <div style={{ display: "grid", gap: "0.75rem", fontSize: "0.9rem" }}>
            <p style={{ margin: 0, color: "var(--erp-text-muted)" }}>
              For login, password reset, or technical issues with{" "}
              <strong>The Paathshala Digital Library</strong> portal, please reach out to:
            </p>
            <div
              style={{
                padding: "0.75rem",
                borderRadius: "var(--erp-radius-sm)",
                border: "1px solid var(--erp-border)",
                background: "var(--erp-bg)",
                display: "grid",
                gap: "0.35rem",
              }}
            >
              <div><strong>Developer & Support:</strong> Uttkarsh Tiwari</div>
              <div><strong>Director:</strong> Sudhanshu Kr. Ray (9123446755)</div>
              <div><strong>Manager:</strong> Chandrabhushan Dubey (7909048221)</div>
            </div>
            <div style={{ display: "flex", justifyContent: "flex-end" }}>
              <Button size="sm" onClick={() => setSupportOpen(false)}>
                Close
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
};

export default LoginPage;
