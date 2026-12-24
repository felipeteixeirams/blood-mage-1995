import type Phaser from 'phaser';

/** Valor de `Phaser.Scenes.Events.ADDED_TO_SCENE` (sem tocar o runtime do Phaser). */
const ADDED_TO_SCENE = 'addedtoscene';

/**
 * Dono dos objetos criados por um andar: registra tudo que entra na cena durante
 * `capture()` (piso, paredes, armadilhas, barris, decoração, tochas) e destrói na
 * troca. Só enxerga criação síncrona; o que vive além do andar (jogador, HUD,
 * atmosfera) deve ser criado fora de `capture()`.
 *
 * Tweens não precisam de limpeza aqui: o Phaser encerra o tween cujo alvo foi destruído.
 */
export class FloorScope {
  private objects: Phaser.GameObjects.GameObject[] = [];

  constructor(private scene: Phaser.Scene) {}

  /** Executa `build` registrando todo GameObject que ele adicionar à cena. */
  public capture<T>(build: () => T): T {
    // `events` só falta em mocks de teste
    this.scene.events?.on(ADDED_TO_SCENE, this.register);
    try {
      return build();
    } finally {
      this.scene.events?.off(ADDED_TO_SCENE, this.register);
    }
  }

  /** Destrói tudo que foi registrado. Objetos já destruídos são ignorados pelo Phaser. */
  public destroyAll(): void {
    const objects = this.objects;
    this.objects = [];
    objects.forEach((obj) => obj.destroy());
  }

  private readonly register = (obj: Phaser.GameObjects.GameObject): void => {
    // Emissores pertencem a sistemas da cena, que guardam a referência e a reutilizam
    // entre andares (ex.: pólen da floresta em AdvancedParticles).
    if (obj.type === 'ParticleEmitter') return;
    this.objects.push(obj);
  };
}
