import { Component, Inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { FormsModule } from '@angular/forms';

type WaterNeedCategory = 'LOW' | 'MODERATE' | 'HIGH' | 'CUSTOM';
type PlantCategory =
  | 'INDOOR_ORNAMENTAL'
  | 'AROMATIC_HERBS'
  | 'FRUIT_VEGETABLES'
  | 'LEAFY_VEGETABLES'
  | 'SUCCULENTS'
  | 'OUTDOOR_GENERAL'
  | 'CUSTOM';

interface DialogConfig {
  plantCategory: PlantCategory;
  plantType: string;
  name: string;
  humidityThreshold: number | null;
  humidityMax: number | null;
  temperatureThreshold: number | null;
  waterNeedCategory: WaterNeedCategory;
  irrigationDurationSec: number;
  minIntervalBetweenIrrigationMin: number;
  allowNightIrrigation: boolean;
  rainProtectionEnabled: boolean;
  systemMode?: 'AUTO' | 'OFF';
  ledMode?: 'ECO' | 'STATUS' | 'SCHEDULED' | 'MANUAL';
  programState: boolean;
  lastWatered: string | null;
}

interface Preset {
  humidityThreshold: number;
  humidityMax: number;
  irrigationDurationSec: number;
  minIntervalBetweenIrrigationMin: number;
  allowNightIrrigation: boolean;
  rainProtectionEnabled: boolean;
  temperatureThreshold: number;
}

@Component({
  selector: 'app-config-dialog',
  standalone: true,
  imports: [FormsModule, CommonModule],
  template: `
    <h2 mat-dialog-title>Nuevo perfil de planta</h2>
    <form (ngSubmit)="save()" class="config-form">
      <div class="grid">
        <div class="field">
          <label>
            Categoria de planta
            <span class="info-tip">
              <span class="icon">i</span>
              <span class="tip-box">Agrupa el tipo de cultivo y aplica recomendaciones completas.</span>
            </span>
          </label>
          <select [(ngModel)]="data.config.plantCategory" name="plantCategory" required (change)="onPlantCategoryChange()">
            <option *ngFor="let option of plantCategoryOptions" [value]="option.id">{{ option.label }}</option>
          </select>
          <small>{{ getPlantCategoryDescription() }}</small>
          <small *ngIf="getPlantCategoryExamples()">Ejemplos: {{ getPlantCategoryExamples() }}</small>
        </div>

        <div class="field">
          <label>
            Categoria hidrica
            <span class="info-tip">
              <span class="icon">i</span>
              <span class="tip-box">Define consumo de agua: bajo, moderado o alto.</span>
            </span>
          </label>
          <select [(ngModel)]="data.config.waterNeedCategory" name="waterNeedCategory" required (change)="onWaterCategoryChange()">
            <option value="LOW">Bajo consumo</option>
            <option value="MODERATE">Consumo moderado</option>
            <option value="HIGH">Alto consumo</option>
            <option value="CUSTOM">Personalizado</option>
          </select>
        </div>

        <div class="field">
          <label>
            Tipo de planta
            <span class="info-tip">
              <span class="icon">i</span>
              <span class="tip-box">Especie puntual para identificar el perfil.</span>
            </span>
          </label>
          <select [(ngModel)]="data.config.plantType" name="plantType" required>
            <option *ngFor="let type of availablePlantTypes" [value]="type">{{ type }}</option>
          </select>
        </div>

        <div class="field">
          <label>Nombre del perfil</label>
          <input [(ngModel)]="data.config.name" name="name" required />
        </div>

        <div class="field">
          <label>Humedad minima de suelo (%)</label>
          <div class="editable-wrap">
            <input
              type="number"
              [(ngModel)]="data.config.humidityThreshold"
              name="humidityThreshold"
              min="0"
              max="100"
              [readonly]="!editable.humidityThreshold"
              required />
            <button type="button" class="edit-btn" (click)="toggleEdit('humidityThreshold')" title="Editar valor recomendado">Edit</button>
          </div>
        </div>

        <div class="field">
          <label>Humedad maxima opcional (%)</label>
          <div class="editable-wrap">
            <input
              type="number"
              [(ngModel)]="data.config.humidityMax"
              name="humidityMax"
              min="0"
              max="100"
              [readonly]="!editable.humidityMax" />
            <button type="button" class="edit-btn" (click)="toggleEdit('humidityMax')" title="Editar valor recomendado">Edit</button>
          </div>
        </div>

        <div class="field">
          <label>Temperatura minima ambiente (C)</label>
          <div class="editable-wrap">
            <input
              type="number"
              [(ngModel)]="data.config.temperatureThreshold"
              name="temperatureThreshold"
              [readonly]="!editable.temperatureThreshold"
              required />
            <button type="button" class="edit-btn" (click)="toggleEdit('temperatureThreshold')" title="Editar valor recomendado">Edit</button>
          </div>
        </div>

        <div class="field">
          <label>Duracion de riego (segundos)</label>
          <div class="editable-wrap">
            <input
              type="number"
              [(ngModel)]="data.config.irrigationDurationSec"
              name="irrigationDurationSec"
              min="5"
              [readonly]="!editable.irrigationDurationSec"
              required />
            <button type="button" class="edit-btn" (click)="toggleEdit('irrigationDurationSec')" title="Editar valor recomendado">Edit</button>
          </div>
        </div>

        <div class="field">
          <label>Intervalo minimo entre riegos (min, 0 = desactivado para pruebas)</label>
          <div class="editable-wrap">
            <input
              type="number"
              [(ngModel)]="data.config.minIntervalBetweenIrrigationMin"
              name="minIntervalBetweenIrrigationMin"
              min="0"
              [readonly]="!editable.minIntervalBetweenIrrigationMin"
              required />
            <button
              type="button"
              class="edit-btn"
              (click)="toggleEdit('minIntervalBetweenIrrigationMin')"
              title="Editar valor recomendado">
              Edit
            </button>
          </div>
        </div>
      </div>

      <div class="switch-grid">
        <label class="switch-row">
          <span>
            Permitir riego nocturno
            <span class="info-tip">
              <span class="icon">i</span>
              <span class="tip-box">Recomendado solo para alto consumo o hortalizas de hoja.</span>
            </span>
          </span>
          <input type="checkbox" [(ngModel)]="data.config.allowNightIrrigation" name="allowNightIrrigation" />
        </label>

        <label class="switch-row">
          <span>
            Proteccion por lluvia
            <span class="info-tip">
              <span class="icon">i</span>
              <span class="tip-box">Desactiva solo para plantas de interior (sin exposicion a lluvia).</span>
            </span>
          </span>
          <input type="checkbox" [(ngModel)]="data.config.rainProtectionEnabled" name="rainProtectionEnabled" />
        </label>
      </div>

      <div class="actions">
        <button type="submit" class="btn-save">Guardar</button>
        <button type="button" class="btn-cancel" (click)="close()">Cancelar</button>
      </div>
    </form>
  `,
  styles: [
    `
      .config-form { padding: 0.35rem 0.6rem 0.8rem; }
      .grid {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 0.75rem 1rem;
      }
      .field { display: flex; flex-direction: column; gap: 0.34rem; }
      label { font-size: 0.83rem; font-weight: 700; color: #24503a; display: flex; align-items: center; gap: 0.3rem; }
      input, select {
        border: 1px solid #d0e3d7;
        border-radius: 8px;
        padding: 0.54rem 0.62rem;
        font-size: 0.87rem;
      }
      input[readonly] { background: #f7fbf8; color: #355f49; }
      .editable-wrap { display: grid; grid-template-columns: 1fr 48px; gap: 0.35rem; align-items: center; }
      .edit-btn {
        border: 1px solid #cce0d3;
        background: #edf7f1;
        color: #1d5b3b;
        border-radius: 8px;
        height: 34px;
        font-weight: 700;
        cursor: pointer;
        font-size: 0.72rem;
      }
      small { font-size: 0.72rem; color: #5b7768; }
      .switch-grid {
        margin-top: 0.9rem;
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 0.6rem;
      }
      .switch-row {
        display: flex;
        justify-content: space-between;
        align-items: center;
        border: 1px solid #dceae1;
        background: #f8fcfa;
        border-radius: 10px;
        padding: 0.58rem 0.7rem;
      }
      .actions { margin-top: 0.9rem; display: flex; gap: 0.6rem; }
      .btn-save {
        background: #1f7a4d; color: #fff; border: 0; border-radius: 8px; padding: 0.58rem 0.92rem; font-weight: 700;
      }
      .btn-cancel { background: #e7ece9; border: 0; border-radius: 8px; padding: 0.58rem 0.92rem; }
      .info-tip { position: relative; display: inline-flex; align-items: center; }
      .icon {
        width: 16px; height: 16px; border-radius: 999px; display: inline-flex; align-items: center; justify-content: center;
        font-size: 0.69rem; background: #d9efe2; cursor: help;
      }
      .tip-box {
        position: absolute; left: 20px; top: -6px; width: 220px; z-index: 20;
        padding: 0.45rem 0.5rem; border-radius: 8px; background: #173d2b; color: #fff;
        font-size: 0.72rem; line-height: 1.3; opacity: 0; pointer-events: none; transform: translateY(4px); transition: 0.15s;
      }
      .info-tip:hover .tip-box, .info-tip:focus-within .tip-box { opacity: 1; transform: translateY(0); }
      @media (max-width: 860px) {
        .grid, .switch-grid { grid-template-columns: 1fr; }
      }
    `
  ]
})
export class ConfigDialogComponent {
  plantCategoryOptions: Array<{ id: PlantCategory; label: string }> = [
    { id: 'INDOOR_ORNAMENTAL', label: 'Ornamentales de interior' },
    { id: 'AROMATIC_HERBS', label: 'Hierbas aromaticas' },
    { id: 'FRUIT_VEGETABLES', label: 'Hortalizas y fruto' },
    { id: 'LEAFY_VEGETABLES', label: 'Hortalizas de hoja' },
    { id: 'SUCCULENTS', label: 'Resistentes y suculentas' },
    { id: 'OUTDOOR_GENERAL', label: 'Exterior general' },
    { id: 'CUSTOM', label: 'Personalizado' }
  ];

  availablePlantTypes: string[] = [];

  editable = {
    humidityThreshold: false,
    humidityMax: false,
    temperatureThreshold: false,
    irrigationDurationSec: false,
    minIntervalBetweenIrrigationMin: false
  };

  private readonly categoryPreset: Record<WaterNeedCategory, Partial<Preset>> = {
    LOW: {
      humidityThreshold: 25,
      humidityMax: 45,
      irrigationDurationSec: 12,
      minIntervalBetweenIrrigationMin: 720,
      allowNightIrrigation: false,
      rainProtectionEnabled: true,
      temperatureThreshold: 10
    },
    MODERATE: {
      humidityThreshold: 45,
      humidityMax: 65,
      irrigationDurationSec: 25,
      minIntervalBetweenIrrigationMin: 360,
      allowNightIrrigation: false,
      rainProtectionEnabled: true,
      temperatureThreshold: 12
    },
    HIGH: {
      humidityThreshold: 60,
      humidityMax: 80,
      irrigationDurationSec: 35,
      minIntervalBetweenIrrigationMin: 240,
      allowNightIrrigation: false,
      rainProtectionEnabled: true,
      temperatureThreshold: 15
    },
    CUSTOM: {}
  };

  private readonly plantCategoryPreset: Record<PlantCategory, Partial<DialogConfig>> = {
    INDOOR_ORNAMENTAL: {
      waterNeedCategory: 'MODERATE',
      humidityThreshold: 45,
      humidityMax: 65,
      irrigationDurationSec: 20,
      minIntervalBetweenIrrigationMin: 360,
      allowNightIrrigation: false,
      rainProtectionEnabled: false,
      temperatureThreshold: 12
    },
    AROMATIC_HERBS: {
      waterNeedCategory: 'MODERATE',
      humidityThreshold: 50,
      humidityMax: 70,
      irrigationDurationSec: 25,
      minIntervalBetweenIrrigationMin: 300,
      allowNightIrrigation: false,
      rainProtectionEnabled: true,
      temperatureThreshold: 12
    },
    FRUIT_VEGETABLES: {
      waterNeedCategory: 'MODERATE',
      humidityThreshold: 55,
      humidityMax: 75,
      irrigationDurationSec: 30,
      minIntervalBetweenIrrigationMin: 300,
      allowNightIrrigation: false,
      rainProtectionEnabled: true,
      temperatureThreshold: 12
    },
    LEAFY_VEGETABLES: {
      waterNeedCategory: 'HIGH',
      humidityThreshold: 65,
      humidityMax: 85,
      irrigationDurationSec: 35,
      minIntervalBetweenIrrigationMin: 240,
      allowNightIrrigation: false,
      rainProtectionEnabled: true,
      temperatureThreshold: 15
    },
    SUCCULENTS: {
      waterNeedCategory: 'LOW',
      humidityThreshold: 25,
      humidityMax: 45,
      irrigationDurationSec: 12,
      minIntervalBetweenIrrigationMin: 720,
      allowNightIrrigation: false,
      rainProtectionEnabled: true,
      temperatureThreshold: 10
    },
    OUTDOOR_GENERAL: {
      waterNeedCategory: 'MODERATE',
      humidityThreshold: 50,
      humidityMax: 70,
      irrigationDurationSec: 30,
      minIntervalBetweenIrrigationMin: 360,
      allowNightIrrigation: false,
      rainProtectionEnabled: true,
      temperatureThreshold: 12
    },
    CUSTOM: {}
  };

  private readonly plantTypesByCategory: Record<PlantCategory, string[]> = {
    INDOOR_ORNAMENTAL: ['Potos', 'Monstera', 'Sansevieria'],
    AROMATIC_HERBS: ['Albahaca', 'Cilantro', 'Perejil', 'Menta'],
    FRUIT_VEGETABLES: ['Tomate', 'Pimiento', 'Fresa'],
    LEAFY_VEGETABLES: ['Lechuga', 'Espinaca', 'Acelga'],
    SUCCULENTS: ['Cactus', 'Suculenta', 'Aloe', 'Romero', 'Lavanda'],
    OUTDOOR_GENERAL: ['Exterior mixto'],
    CUSTOM: ['Otra']
  };

  private readonly plantCategoryMeta: Record<PlantCategory, { description: string; examples: string }> = {
    INDOOR_ORNAMENTAL: {
      description: 'Plantas de interior con riego moderado y ambiente controlado.',
      examples: 'Potos, Monstera, Sansevieria'
    },
    AROMATIC_HERBS: {
      description: 'Hierbas culinarias con raiz poco profunda y necesidad estable de humedad.',
      examples: 'Albahaca, cilantro, perejil, menta'
    },
    FRUIT_VEGETABLES: {
      description: 'Hortalizas de fruto con alto impacto de estres hidrico en produccion.',
      examples: 'Tomate, pimiento, fresa'
    },
    LEAFY_VEGETABLES: {
      description: 'Cultivos de hoja de crecimiento rapido y alta evaporacion.',
      examples: 'Lechuga, espinaca, acelga'
    },
    SUCCULENTS: {
      description: 'Plantas resistentes a sequia y sensibles al exceso de agua.',
      examples: 'Cactus, suculentas, aloe, romero, lavanda'
    },
    OUTDOOR_GENERAL: {
      description: 'Plantas de exterior con variabilidad climatica y dependencia de lluvia.',
      examples: 'Macizo exterior general'
    },
    CUSTOM: {
      description: 'Perfil libre para calibracion manual.',
      examples: ''
    }
  };

  constructor(
    public dialogRef: MatDialogRef<ConfigDialogComponent>,
    @Inject(MAT_DIALOG_DATA) public data: { config: DialogConfig }
  ) {
    this.normalizeDefaults();
  }

  onPlantCategoryChange(): void {
    const selected = this.data.config.plantCategory;
    const preset = this.plantCategoryPreset[selected];
    this.data.config = { ...this.data.config, ...preset };
    this.refreshPlantTypeOptions();
    this.lockRecommendedFields();
  }

  onWaterCategoryChange(): void {
    const preset = this.categoryPreset[this.data.config.waterNeedCategory];
    this.data.config = { ...this.data.config, ...preset };
    this.lockRecommendedFields();
  }

  getPlantCategoryDescription(): string {
    return this.plantCategoryMeta[this.data.config.plantCategory]?.description ?? '';
  }

  getPlantCategoryExamples(): string {
    return this.plantCategoryMeta[this.data.config.plantCategory]?.examples ?? '';
  }

  toggleEdit(field: keyof typeof this.editable): void {
    this.editable[field] = !this.editable[field];
  }

  save(): void {
    const cfg = this.data.config;
    if (
      !cfg.name ||
      !cfg.plantType ||
      cfg.humidityThreshold == null ||
      cfg.temperatureThreshold == null ||
      !cfg.irrigationDurationSec ||
      cfg.minIntervalBetweenIrrigationMin == null
    ) {
      return;
    }
    this.dialogRef.close(cfg);
  }

  close(): void {
    this.dialogRef.close();
  }

  private normalizeDefaults(): void {
    const inferredCategory = this.inferPlantCategory(this.data.config.plantCategory, this.data.config.plantType);
    this.data.config = {
      ...this.data.config,
      plantCategory: inferredCategory,
      waterNeedCategory: this.data.config.waterNeedCategory ?? 'MODERATE',
      humidityThreshold: this.data.config.humidityThreshold ?? 50,
      humidityMax: this.data.config.humidityMax ?? 70,
      temperatureThreshold: this.data.config.temperatureThreshold ?? 12,
      irrigationDurationSec: this.data.config.irrigationDurationSec ?? 25,
      minIntervalBetweenIrrigationMin: this.data.config.minIntervalBetweenIrrigationMin ?? 300,
      allowNightIrrigation: this.data.config.allowNightIrrigation ?? false,
      rainProtectionEnabled: this.data.config.rainProtectionEnabled ?? true,
      programState: this.data.config.programState ?? true,
      systemMode: this.data.config.systemMode ?? 'AUTO',
      ledMode: this.data.config.ledMode ?? 'ECO',
      lastWatered: this.data.config.lastWatered ?? null
    };
    this.refreshPlantTypeOptions();
    if (!this.data.config.plantType) {
      this.data.config.plantType = this.availablePlantTypes[0] ?? 'Otra';
    }
    this.lockRecommendedFields();
  }

  private refreshPlantTypeOptions(): void {
    this.availablePlantTypes = this.plantTypesByCategory[this.data.config.plantCategory] ?? ['Otra'];
    if (!this.availablePlantTypes.includes(this.data.config.plantType)) {
      this.data.config.plantType = this.availablePlantTypes[0];
    }
  }

  private inferPlantCategory(rawCategory: string | undefined, plantType: string): PlantCategory {
    if (
      rawCategory === 'INDOOR_ORNAMENTAL' ||
      rawCategory === 'AROMATIC_HERBS' ||
      rawCategory === 'FRUIT_VEGETABLES' ||
      rawCategory === 'LEAFY_VEGETABLES' ||
      rawCategory === 'SUCCULENTS' ||
      rawCategory === 'OUTDOOR_GENERAL' ||
      rawCategory === 'CUSTOM'
    ) {
      return rawCategory;
    }

    const normalized = String(plantType ?? '').trim().toLowerCase();
    const map: Record<string, PlantCategory> = {
      potos: 'INDOOR_ORNAMENTAL',
      monstera: 'INDOOR_ORNAMENTAL',
      sansevieria: 'INDOOR_ORNAMENTAL',
      albahaca: 'AROMATIC_HERBS',
      cilantro: 'AROMATIC_HERBS',
      perejil: 'AROMATIC_HERBS',
      menta: 'AROMATIC_HERBS',
      tomate: 'FRUIT_VEGETABLES',
      pimiento: 'FRUIT_VEGETABLES',
      fresa: 'FRUIT_VEGETABLES',
      lechuga: 'LEAFY_VEGETABLES',
      espinaca: 'LEAFY_VEGETABLES',
      acelga: 'LEAFY_VEGETABLES',
      cactus: 'SUCCULENTS',
      suculenta: 'SUCCULENTS',
      aloe: 'SUCCULENTS',
      romero: 'SUCCULENTS',
      lavanda: 'SUCCULENTS'
    };
    return map[normalized] ?? 'INDOOR_ORNAMENTAL';
  }

  private lockRecommendedFields(): void {
    this.editable = {
      humidityThreshold: false,
      humidityMax: false,
      temperatureThreshold: false,
      irrigationDurationSec: false,
      minIntervalBetweenIrrigationMin: false
    };
  }
}
