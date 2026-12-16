// src/App.tsx
import { lazy, Suspense } from "react";
import { useNavigate } from "react-router";
import { useI18n } from "./i18n";
import "./App.css";
import "./hero.css";
import { Button } from "@composition/shared/components";
import { useBuilderChromeTheme } from "./builder/hooks/useBuilderChromeTheme";
import { readValidAuth } from "./auth/license/localAuth";

const HeroGridDemo = lazy(() =>
  import("./dotGrid/HeroGridDemo").then((m) => ({ default: m.HeroGridDemo })),
);

function App() {
  const { t } = useI18n();
  const navigate = useNavigate();
  useBuilderChromeTheme();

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
                {t("dashboard.subtitle")}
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
              {t("dashboard.start")}
            </Button>
          </div>
        </div>
        <Suspense fallback={null}>
          <HeroGridDemo />
        </Suspense>
      </section>
    </main>
  );
}

export default App;
