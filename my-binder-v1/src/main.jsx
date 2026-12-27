import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import CardProvider from "./context/CardContext";
import BinderProvider from "./context/BinderContext";
import AuthProvider from "./context/AuthContext";
import UserPreferencesProvider from "./context/UserPreferencesContext";
import DialogProvider from "./context/DialogContext";
import "./styles/design.css";
import "./index.css";
import App from "./App.jsx";

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <BrowserRouter>
      <DialogProvider>
        <AuthProvider>
          <CardProvider>
            <BinderProvider>
              <UserPreferencesProvider>
                <App />
              </UserPreferencesProvider>
            </BinderProvider>
          </CardProvider>
        </AuthProvider>
      </DialogProvider>
    </BrowserRouter>
  </StrictMode>
);