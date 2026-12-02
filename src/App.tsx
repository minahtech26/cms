import { HashRouter } from "react-router-dom";
import { ThemeProvider, ToastProvider } from "@/components/providers";
import { AppProvider } from "@/lib/store";
import { AppRoutes } from "@/routes";

export default function App() {
  return (
    <ThemeProvider>
      <ToastProvider>
        <AppProvider>
          <HashRouter>
            <AppRoutes />
          </HashRouter>
        </AppProvider>
      </ToastProvider>
    </ThemeProvider>
  );
}
