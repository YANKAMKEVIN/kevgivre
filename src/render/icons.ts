import type { IconId } from '../data/items';

type G = CanvasRenderingContext2D;

/** Pictogrammes des objets, dessinés en vectoriel (inventaire et carte). */
export function drawIcon(g: G, icon: IconId, cx: number, cy: number, size: number, tint: string): void {
  const s = size / 32;
  g.save();
  g.translate(cx, cy);
  g.scale(s, s);
  g.lineJoin = 'round';
  g.lineCap = 'round';
  const fill = (c: string): void => {
    g.fillStyle = c;
  };
  const stroke = (c: string, w = 2): void => {
    g.strokeStyle = c;
    g.lineWidth = w;
  };
  const dark = 'rgba(10,12,16,0.85)';
  switch (icon) {
    case 'knife':
      fill(tint);
      g.beginPath();
      g.moveTo(-12, 8);
      g.lineTo(8, -12);
      g.lineTo(11, -10);
      g.lineTo(-6, 10);
      g.closePath();
      g.fill();
      fill('#5a3a24');
      g.fillRect(-14, 7, 7, 5);
      break;
    case 'revolver':
      fill(tint);
      g.fillRect(-12, -6, 22, 6);
      g.fillRect(-4, -8, 9, 10);
      fill('#4a3424');
      g.beginPath();
      g.moveTo(-12, 0);
      g.lineTo(-6, 0);
      g.lineTo(-9, 11);
      g.lineTo(-14, 10);
      g.closePath();
      g.fill();
      break;
    case 'shotgun':
      fill('#2c2f33');
      g.fillRect(-14, -5, 26, 4);
      fill(tint);
      g.beginPath();
      g.moveTo(-14, -2);
      g.lineTo(-2, -2);
      g.lineTo(-4, 2);
      g.lineTo(-14, 6);
      g.closePath();
      g.fill();
      break;
    case 'bullets':
      for (let i = 0; i < 4; i++) {
        fill('#b08a3a');
        g.fillRect(-10 + i * 6, -4, 4, 12);
        fill(tint);
        g.beginPath();
        g.arc(-8 + i * 6, -4, 2, Math.PI, 0);
        g.fill();
      }
      break;
    case 'shells':
      for (let i = 0; i < 3; i++) {
        fill(tint);
        g.fillRect(-9 + i * 7, -8, 5, 12);
        fill('#d4b25a');
        g.fillRect(-9 + i * 7, 4, 5, 4);
      }
      break;
    case 'flare':
      fill(tint);
      g.fillRect(-3, -10, 6, 18);
      fill('#ffe08a');
      g.beginPath();
      g.arc(0, -11, 3.5, 0, Math.PI * 2);
      g.fill();
      break;
    case 'gauze':
      fill(tint);
      g.fillRect(-10, -7, 20, 14);
      stroke('#c44', 2.5);
      g.beginPath();
      g.moveTo(0, -4);
      g.lineTo(0, 4);
      g.moveTo(-4, 0);
      g.lineTo(4, 0);
      g.stroke();
      break;
    case 'bandage':
      fill(tint);
      g.beginPath();
      g.arc(0, 0, 9, 0, Math.PI * 2);
      g.fill();
      fill('#c9c2b0');
      g.beginPath();
      g.arc(0, 0, 4, 0, Math.PI * 2);
      g.fill();
      break;
    case 'bottle':
    case 'oil':
      fill(dark);
      g.fillRect(-3, -12, 6, 5);
      fill(tint);
      g.beginPath();
      g.moveTo(-7, -6);
      g.lineTo(7, -6);
      g.lineTo(8, 10);
      g.lineTo(-8, 10);
      g.closePath();
      g.fill();
      fill('rgba(255,255,255,0.35)');
      g.fillRect(-5, -4, 3, 10);
      break;
    case 'vial':
      fill(tint);
      g.fillRect(-4, -10, 8, 20);
      fill('#e8e2d0');
      g.fillRect(-5, -12, 10, 4);
      break;
    case 'matches':
      fill('#6b4a2a');
      g.fillRect(-10, -6, 20, 12);
      for (let i = 0; i < 4; i++) {
        fill('#e8d6a8');
        g.fillRect(-7 + i * 4, -11, 2, 9);
        fill('#c43a2a');
        g.fillRect(-7 + i * 4, -12, 2, 3);
      }
      break;
    case 'bag':
      fill(tint);
      g.fillRect(-11, -5, 22, 14);
      stroke('#3a2618', 2);
      g.beginPath();
      g.arc(0, -5, 7, Math.PI, 0);
      g.stroke();
      break;
    case 'key':
      stroke(tint, 3.5);
      g.beginPath();
      g.arc(-6, 0, 5, 0, Math.PI * 2);
      g.moveTo(-1, 0);
      g.lineTo(12, 0);
      g.moveTo(9, 0);
      g.lineTo(9, 5);
      g.moveTo(5, 0);
      g.lineTo(5, 4);
      g.stroke();
      break;
    case 'fuse':
      fill(tint);
      g.fillRect(-6, -10, 12, 20);
      fill('#8a8f96');
      g.fillRect(-7, -12, 14, 4);
      g.fillRect(-7, 8, 14, 4);
      break;
    case 'rope':
      stroke(tint, 3);
      for (let i = 0; i < 3; i++) {
        g.beginPath();
        g.ellipse(0, 0, 11 - i * 3.5, 8 - i * 2.5, 0, 0, Math.PI * 2);
        g.stroke();
      }
      g.beginPath();
      g.moveTo(8, 4);
      g.lineTo(13, 12);
      g.stroke();
      break;
    case 'dynamite':
      fill(tint);
      for (let i = -1; i <= 1; i++) g.fillRect(i * 7 - 3, -9, 6, 18);
      stroke('#3a2a1a', 1.5);
      g.beginPath();
      g.moveTo(-10, 2);
      g.lineTo(10, 2);
      g.stroke();
      stroke('#e8e2cf', 1.5);
      g.beginPath();
      g.moveTo(0, -9);
      g.quadraticCurveTo(4, -15, 9, -13);
      g.stroke();
      fill('#ffd28a');
      g.fillRect(8, -15, 3, 3);
      break;
    case 'crank':
      stroke(tint, 4);
      g.beginPath();
      g.moveTo(-10, 8);
      g.lineTo(-10, -6);
      g.lineTo(8, -6);
      g.lineTo(8, 4);
      g.stroke();
      break;
    case 'cylinder':
      fill(tint);
      g.fillRect(-11, -5, 22, 10);
      fill('#fff3c4');
      for (let i = 0; i < 8; i++) g.fillRect(-9 + i * 2.6, -7 + (i % 3) * 4, 1.5, 2);
      break;
    case 'medal':
      fill(tint);
      g.beginPath();
      g.arc(0, 2, 9, 0, Math.PI * 2);
      g.fill();
      fill('rgba(0,0,0,0.3)');
      g.beginPath();
      g.arc(0, 2, 5, 0, Math.PI * 2);
      g.fill();
      fill('#7a1620');
      g.fillRect(-3, -12, 6, 6);
      break;
    case 'salt':
      for (let i = 0; i < 5; i++) {
        fill(i % 2 ? tint : '#ff8a6a');
        g.beginPath();
        g.moveTo(-8 + i * 4, 6);
        g.lineTo(-6 + i * 4, -6 + (i % 2) * 4);
        g.lineTo(-4 + i * 4, 6);
        g.fill();
      }
      break;
    case 'syringe':
      fill('#dfe6ea');
      g.fillRect(-12, -3, 18, 6);
      fill(tint);
      g.fillRect(-9, -2, 12, 4);
      stroke('#dfe6ea', 1.5);
      g.beginPath();
      g.moveTo(6, 0);
      g.lineTo(13, 0);
      g.moveTo(-12, -5);
      g.lineTo(-12, 5);
      g.stroke();
      break;
    default:
      break;
  }
  g.restore();
}
