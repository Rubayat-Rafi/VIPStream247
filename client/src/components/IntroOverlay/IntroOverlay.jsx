import { useState } from "react";

const INTRO_CSS = `
#shtv{position:fixed;inset:0;z-index:99999;display:grid;place-content:center;justify-items:center;gap:clamp(10px,2.4vh,16px);
  padding:24px 16px;box-sizing:border-box;touch-action:manipulation;-webkit-tap-highlight-color:transparent;
  background:radial-gradient(circle at 50% 42%,var(--bg-elevated,#172033),var(--bg-primary,#0b0f17) 70%);cursor:pointer;overflow:hidden;
  animation:shtv-out .55s 3s cubic-bezier(.7,0,.3,1) forwards}
#shtv .logo{position:relative;width:min(28vw,18vh,116px);aspect-ratio:1}
#shtv .logo img{position:absolute;inset:0;width:100%;height:100%;opacity:0;object-fit:contain}
#shtv .top{animation:shtv-spin .9s .1s cubic-bezier(.2,.8,.2,1) forwards}
#shtv .bot{animation:shtv-spin .9s .3s cubic-bezier(.2,.8,.2,1) forwards}
#shtv .tri{animation:shtv-pop .5s .85s cubic-bezier(.2,1.6,.4,1) forwards}
#shtv .name{font:italic 800 clamp(18px,4vw,26px)/1.25 "Plus Jakarta Sans","Inter",sans-serif;letter-spacing:-.02em;color:var(--text-primary,#f8fafc);white-space:nowrap;padding:0 .15em;max-width:100%;text-align:center;
  clip-path:inset(0 100% 0 0);animation:shtv-write 1s 1.2s ease-in-out forwards}
#shtv .name span{color:var(--accent,#16c75a)}
#shtv .tag{margin:clamp(-8px,-1.2vh,-4px) 0 0;color:var(--text-muted,#94a3b8);font:500 clamp(11px,2.5vw,13px)/1.4 "Plus Jakarta Sans","Inter",sans-serif;text-align:center;max-width:90vw;opacity:0;animation:shtv-fade .5s 2.1s forwards}
#shtv .bar{width:min(40vw,144px);height:3px;background:var(--border-subtle,rgba(255,255,255,0.12));border-radius:999px;overflow:hidden}
#shtv .bar i{display:block;height:100%;background:var(--accent,#16c75a);transform-origin:left;transform:scaleX(0);animation:shtv-load 2.6s .2s ease-in-out forwards}
@keyframes shtv-spin{from{opacity:0;transform:rotate(-200deg) scale(.7)}to{opacity:1;transform:none}}
@keyframes shtv-pop{from{opacity:0;transform:scale(0)}to{opacity:1;transform:none}}
@keyframes shtv-write{to{clip-path:inset(0 0 0 0)}}
@keyframes shtv-fade{to{opacity:1}}
@keyframes shtv-load{to{transform:scaleX(1)}}
@keyframes shtv-out{to{transform:translateY(-100%);visibility:hidden}}
@media (prefers-reduced-motion:reduce){
  #shtv *{animation-duration:.01s!important;animation-delay:0s!important}
  #shtv{animation:shtv-fade-out .3s 1.2s forwards}
}
@keyframes shtv-fade-out{to{opacity:0;visibility:hidden}}
`;

function shouldShowIntro() {
  if (typeof window === "undefined") return false;
  return window.location.pathname === "/";
}

export default function IntroOverlay() {
  const [visible, setVisible] = useState(shouldShowIntro);

  if (!visible) return null;

  const dismiss = () => {
    setVisible(false);
  };

  return (
    <>
      <style>{INTRO_CSS}</style>
      <div
        id="shtv"
        role="img"
        aria-label="VIAPLAYCAST is loading. Tap to skip."
        onClick={dismiss}
        onAnimationEnd={(e) => {
          if (e.target === e.currentTarget) dismiss();
        }}
      >
        <div className="logo">
          <img className="top" src="/intro-top.png" alt="" decoding="async" />
          <img className="bot" src="/intro-bot.png" alt="" decoding="async" />
          <img className="tri" src="/intro-tri.png" alt="" decoding="async" />
        </div>
        <div className="name">
          VIAPLAY<span>CAST</span>
        </div>
        <p className="tag">Live sports and entertainment</p>
        <div className="bar">
          <i />
        </div>
      </div>
    </>
  );
}
