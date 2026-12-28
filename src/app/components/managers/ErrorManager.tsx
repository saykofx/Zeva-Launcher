import { Component, type ErrorInfo, type ReactNode } from "react";
import { motion } from "framer-motion";
import { AlertTriangle } from "lucide-react";

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
  errorInfo: ErrorInfo | null;
}

/** React error boundary only — no console.error / window overlay hijack. */
class ErrorManager extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = {
      hasError: false,
      error: null,
      errorInfo: null,
    };
  }

  static getDerivedStateFromError(error: Error): Partial<State> {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.warn("ErrorManager caught a component error:", error, errorInfo);
    this.setState({
      hasError: true,
      error,
      errorInfo,
    });
  }

  copyErrorToClipboard = () => {
    const { error, errorInfo } = this.state;
    const errorText = `
Error: ${error?.message || "Unknown error"}
Type: ${error?.name || "Unknown"}

Stack Trace:
${error?.stack || "No stack trace available"}

Component Stack:
${errorInfo?.componentStack || "No component stack available"}
    `.trim();

    navigator.clipboard.writeText(errorText).catch(() => {});
  };

  resetError = () => {
    this.setState({
      hasError: false,
      error: null,
      errorInfo: null,
    });
  };

  render() {
    if (this.state.hasError) {
      const { error } = this.state;

      return (
        <motion.div
          initial={{ opacity: 0, scale: 0.9, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ duration: 0.15, ease: "easeOut" }}
          className="w-full h-full flex items-center justify-center p-6 backdrop-blur-sm rounded-lg relative overflow-hidden"
        >
          <div className="text-center max-w-md z-10 relative">
            <div className="w-12 h-12 bg-Zeva-error/20 border border-Zeva-error text-Zeva-error rounded-full flex items-center justify-center mx-auto mb-4">
              <AlertTriangle className="w-6 h-6 text-Zeva-error/90" />
            </div>

            <h3 className="text-Zeva-error font-medium mb-2">Component Error</h3>

            <p
              className="text-sm font-mono break-words p-2 rounded-lg bg-zinc-700/20 text-Zeva-error/90"
              style={{ whiteSpace: "pre-wrap" }}
            >
              {error?.message || "An unknown error occurred"}
            </p>

            <div className="mt-4 flex justify-center gap-4 relative">
              <button
                type="button"
                onClick={this.copyErrorToClipboard}
                className="px-4 py-2 border border-white/30 text-white rounded-lg text-sm font-medium transition-colors cursor-pointer hover:bg-white/10"
                title="Copy error details to clipboard"
              >
                Copy Error
              </button>

              <button
                type="button"
                onClick={this.resetError}
                className="bg-Zeva-error hover:bg-Zeva-error/80 ring-2 ring-Zeva-error/40 text-white rounded-lg px-4 py-2 text-sm font-medium transition-colors cursor-pointer relative z-10"
              >
                Try Again
              </button>
            </div>
          </div>
        </motion.div>
      );
    }

    return this.props.children;
  }
}

export default ErrorManager;
