import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import { Button, Card, Input } from "../components/ui";
import { useAuth } from "../context/AuthContext";
import logoImg from "../assets/logo.jpg";

const LoginPage = () => {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [username, setUsername] = useState("admin");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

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
    <div
      style={{
        minHeight: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "1rem",
        background: "var(--erp-bg)",
      }}
    >
      <div style={{ width: "100%", maxWidth: "420px", display: "grid", gap: "1rem" }}>
        <div style={{ display: "flex", justifyContent: "center" }}>
          <img
            src={logoImg}
            alt="The Paathshala Digital Library"
            style={{ width: "96px", height: "96px", objectFit: "contain", borderRadius: "12px" }}
          />
        </div>
        <Card
          title="The Paathshala Digital Library"
          subtitle="Admin Control Panel — Sign in to continue"
        >
          <form onSubmit={handleSubmit} style={{ display: "grid", gap: "1rem" }}>
            <Input
              label="Admin Username"
              name="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              required
              autoFocus
            />
            <Input
              label="Password"
              name="password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter admin password"
              required
            />
            <Button type="submit" fullWidth isLoading={loading}>
              Sign In
            </Button>
          </form>
        </Card>
      </div>
    </div>
  );
};

export default LoginPage;
