/**
 * [INPUT]: 依赖 phaser 的 GameObjects.Text 基类与 Tweens
 * [OUTPUT]: 对外提供 CustomText 类（链式 API：bounce / typeWriter / makeButton / fadeIn / fadeOut）
 * [POS]: objects 中**唯一继承 Phaser 对象的类**（其余皆包装）——因为它要的正是 Text 的渲染行为。
 *        全层文字都该走它而非裸用 scene.add.text；被所有场景、UISystem、Player、FpsDisplay、PingDisplay 消费
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */
import * as Phaser from 'phaser';

/** Applies a default style to the text. Can also add animations and interactions. */
export class CustomText extends Phaser.GameObjects.Text {
  private color: string | CanvasGradient | CanvasPattern;
  private bounceTween?: Phaser.Tweens.Tween;

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    text: string | string[],
    style?: Phaser.Types.GameObjects.Text.TextStyle
  ) {
    const defaultStyle: Phaser.Types.GameObjects.Text.TextStyle = {
      fontFamily: 'Roboto',
      fontSize: 24,
      color: '#ffffff',
      stroke: '#000000',
      strokeThickness: 4,
      align: 'center',
    };

    const mergedStyle = { ...defaultStyle, ...style };

    super(scene, x, y, text, mergedStyle);
    this.setDepth(103);

    this.color = mergedStyle.color as string;

    scene.add.existing(this);
  }

  public bounce(height = 10, duration = 1000): this {
    if (this.bounceTween) {
      this.bounceTween.stop();
      this.bounceTween.destroy();
    }

    this.bounceTween = this.scene.tweens.add({
      targets: this,
      y: `-=${height}`,
      duration: duration / 2,
      ease: 'Sine.easeInOut',
      yoyo: true,
      repeat: -1,
    });

    return this;
  }

  public typeWriter(speed = 50): this {
    const fullText = String(this.text);
    this.text = '';

    let index = 0;
    const timer = this.scene.time.addEvent({
      delay: speed,
      callback: () => {
        this.text += fullText[index];
        index++;

        if (index >= fullText.length) {
          timer.destroy();
        }
      },
      repeat: fullText.length - 1,
    });

    return this;
  }

  public makeButton(hoverColor = '#ff00ff', callback = () => {}): this {
    this.setInteractive({ useHandCursor: true })
      .on('pointerover', () => {
        this.setColor(hoverColor);
      })
      .on('pointerout', () => {
        this.setColor(this.color);
      })
      .on('pointerdown', callback);

    return this;
  }

  public fadeIn(duration = 500, delay = 0): this {
    this.setAlpha(0);
    this.scene.tweens.add({
      targets: this,
      alpha: 1,
      duration: duration,
      delay: delay,
    });

    return this;
  }

  public fadeOut(duration = 500): this {
    this.scene.tweens.add({
      targets: this,
      alpha: 0,
      duration: duration,
    });

    return this;
  }
}
