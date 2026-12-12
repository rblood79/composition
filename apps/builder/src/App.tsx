// src/App.tsx
import { useEffect } from "react";
import { useNavigate } from "react-router";
import "./App.css";
import "./hero.css";
import { Button } from "@composition/shared/components";
import { readValidAuth } from "./auth/license/localAuth";

function App() {
  const navigate = useNavigate();
  // 테마는 저장된 값 → 시스템 설정 순으로 정한다 (토글 없음). 랜딩은 빌더 chrome 팔레트
  //   (`data-context="builder"`) 를 쓴다 — `preview-system.css` 는 테마 색을 계산하지 않는다 (ADR-293).
  useEffect(() => {
    const saved = localStorage.getItem("theme");
    const isDark = saved
      ? saved === "dark"
      : window.matchMedia("(prefers-color-scheme: dark)").matches;
    const theme = isDark ? "dark" : "light";
    document.documentElement.setAttribute("data-theme", theme);
    document.documentElement.setAttribute("data-builder-theme", theme);
    return () => document.documentElement.removeAttribute("data-builder-theme");
  }, []);

  return (
    <main className="main" data-context="builder">
      <section className="welcome-wrapper">
        <div className="welcome-container">
          <div className="logo-container">
            <div className="logo">ICONIC FUTURE</div>
          </div>
          <div className="header-container">
            <div className="landing-header">
              <h1 className="landing-header-title">COMPOSE</h1>
              <p className="landing-header-subtitle">
                Bespoke by design, cutting-edge platform.
              </p>
            </div>
          </div>
          <div className="landing-cta">
            <Button
              variant="accent"
              size="XL"
              onPress={() =>
                navigate(readValidAuth() ? "/dashboard" : "/signin")
              }
            >
              Start App
            </Button>
          </div>
        </div>
      </section>
    </main>
  );
}

export default App;
