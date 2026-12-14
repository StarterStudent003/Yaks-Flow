import React from 'react';
import '../styles/background.css';

export const BackgroundFX: React.FC = () => (
  <div className="yaks-bg-root" aria-hidden="true">
    <div className="yaks-bg-silver-waves" />
    <div className="yaks-bg-silver-mist" />
    <div className="yaks-bg-sheen" />
    <div className="yaks-bg-crimson-aura" />
    <div className="yaks-bg-purple-aura" />
    <div className="yaks-bg-horizon yaks-bg-horizon-top" />
    <div className="yaks-bg-horizon yaks-bg-horizon-bottom" />
    <div className="yaks-bg-vignette" />
  </div>
);

export default BackgroundFX;
