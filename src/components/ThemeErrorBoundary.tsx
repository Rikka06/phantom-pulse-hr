import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ThemeErrorBoundaryProps {
  themeId: string;
  themeName: string;
  children: ReactNode;
}

interface ThemeErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

/**
 * Isolates rendering faults inside any single theme plugin so the app shell
 * and theme switcher stay responsive.
 */
export class ThemeErrorBoundary extends Component<
  ThemeErrorBoundaryProps,
  ThemeErrorBoundaryState
> {
  public state: ThemeErrorBoundaryState = {
    hasError: false,
    errorMessage: '',
  };

  public static getDerivedStateFromError(error: Error): ThemeErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error.message || '主题渲染发生未知异常',
    };
  }

  public componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error(`[ThemeErrorBoundary:${this.props.themeId}]`, error, info);
  }

  public componentDidUpdate(prevProps: ThemeErrorBoundaryProps): void {
    if (prevProps.themeId !== this.props.themeId && this.state.hasError) {
      this.setState({ hasError: false, errorMessage: '' });
    }
  }

  private handleRetry = (): void => {
    this.setState({ hasError: false, errorMessage: '' });
  };

  public render(): ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="theme-error-fallback" role="alert">
        <div className="theme-error-card">
          <div className="theme-error-icon">
            <AlertTriangle size={28} />
          </div>
          <h2>主题渲染异常：{this.props.themeName}</h2>
          <p className="theme-error-msg">{this.state.errorMessage}</p>
          <p className="theme-error-hint">
            你可以点击重试，或在控制面板中切换其他主题皮肤。
          </p>
          <button
            type="button"
            className="shell-btn shell-btn-primary"
            onClick={this.handleRetry}
          >
            <RotateCcw size={15} />
            <span>重试加载主题</span>
          </button>
        </div>
      </div>
    );
  }
}
