'use client';
// Small runtime for screens imported from the design canvas. Each imported screen keeps the design's
// logic class (props, state, renderVals) and this hook runs it inside a React component.
// Screens rewritten by hand use ordinary hooks and do not need this.
import { useEffect, useReducer, useState } from 'react';
import { useTheme } from './theme';

export class DCLogic {
  constructor() {
    this.props = {};
    this.state = {};
    this.__update = () => {};
  }

  setState(patch) {
    const next = typeof patch === 'function' ? patch(this.state, this.props) : patch;
    this.state = { ...this.state, ...next };
    this.__update();
  }

  forceUpdate() {
    this.__update();
  }
}

export function useDC(Logic, props) {
  const [instance] = useState(() => new Logic());
  const [, update] = useReducer((n) => n + 1, 0);
  const theme = useTheme();
  instance.props = { theme, ...props };
  instance.__update = update;
  useEffect(() => {
    instance.componentDidMount?.();
    return () => instance.componentWillUnmount?.();
  }, [instance]);
  return instance.renderVals();
}
