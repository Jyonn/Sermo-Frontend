import { Component, type ErrorInfo, type ReactNode } from "react";
import {reportFault} from '../lib/operations';
import { useLocation } from "react-router-dom";

import { isRouteResourceLoadError } from "../lib/routeResources";
import { RouteResourceState } from "./RouteResourceState";

interface BoundaryProps {
  children: ReactNode;
  resetKey: string;
  optional: boolean;
}

interface BoundaryState {
  failure: "error" | "runtime-error" | null;
  resetKey: string;
}

class RouteResourceErrorBoundary extends Component<BoundaryProps, BoundaryState> {
  state: BoundaryState = { failure: null, resetKey: this.props.resetKey };

  static getDerivedStateFromError(error: unknown): Pick<BoundaryState, "failure"> {
    return { failure: isRouteResourceLoadError(error) ? "error" : "runtime-error" };
  }

  static getDerivedStateFromProps(props: BoundaryProps, state: BoundaryState) {
    return props.resetKey === state.resetKey ? null : { failure: null, resetKey: props.resetKey };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    reportFault(error,isRouteResourceLoadError(error)?'chunk':'render');
    const message = isRouteResourceLoadError(error) ? "[sermo:route-resource] load-failed" : "[sermo:route] render-failed";
    console.error(message, { error, componentStack: info.componentStack });
  }

  retry = () => this.setState({ failure: null });

  render() {
    const { failure } = this.state;
    if (!failure) return this.props.children;
    if (this.props.optional) return null;
    return <RouteResourceState status={failure} onRetry={failure === "runtime-error" ? this.retry : undefined} />;
  }
}

export function RouteResourceBoundary({ children, optional = false }: { children: ReactNode; optional?: boolean }) {
  const location = useLocation();
  return (
    <RouteResourceErrorBoundary
      optional={optional}
      resetKey={`${location.pathname}${location.search}`}
    >
      {children}
    </RouteResourceErrorBoundary>
  );
}
