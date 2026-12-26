import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { MatAutocompleteModule } from '@angular/material/autocomplete';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { TranslocoPipe } from '@jsverse/transloco';
import { of } from 'rxjs';
import { safeResource } from '../../../../application/safe-resource';
import {
  MrwAgency,
  VENEZUELA_STATES,
  formatMrwAddress,
  formatMrwAgencyLabel,
  formatMrwCity,
} from '../../../../core/model/venezuela.model';
import { ReferenceDataRepository } from '../../../../core/ports/reference-data.repository';
import { CustomerDetailsForm } from '../../utils/customer-details.form';

const LARA_STATE = 'Lara';
const LARA_CITY = 'Barquisimeto';
const LARA_DELIVERY_ADDRESS = 'Entrega en Barquisimeto - coordinar por WhatsApp';

const normalizeSearch = (value: string): string =>
  value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();

export interface MrwAgencyOption {
  agency: MrwAgency;
  label: string;
  showState: boolean;
}

@Component({
  selector: 'cs-customer-details-form',
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: true,
  imports: [
    NgTemplateOutlet,
    ReactiveFormsModule,
    MatAutocompleteModule,
    MatButtonModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatSelectModule,
    TranslocoPipe,
  ],
  templateUrl: './customer-details-form.component.html',
  styleUrl: './customer-details-form.component.scss',
})
export class CustomerDetailsFormComponent {
  private readonly referenceData = inject(ReferenceDataRepository, { optional: true });

  public readonly group = input.required<CustomerDetailsForm>();
  public readonly section = input<'all' | 'contact' | 'shipping'>('all');
  public readonly shippingHintKey = input<string>();
  public readonly localLaraNotice = input(false);
  public readonly states = VENEZUELA_STATES;

  public readonly selectedState = signal('');
  public readonly customerPhone = signal('');
  public readonly agencyQuery = signal('');
  public readonly selectedAgencyId = signal<number | null>(null);
  private savedNonLara: { address: string; city: string; zip: string } | null = null;

  public readonly agenciesResource = safeResource({
    stream: () => this.referenceData?.listMrwAgencies() ?? of([]),
  });

  public readonly allAgencies = computed(() => this.agenciesResource.value() ?? []);
  public readonly hasAgencies = computed(
    () => this.allAgencies().length > 0 || this.agenciesResource.isLoading(),
  );
  public readonly isLaraLocal = computed(
    () => this.localLaraNotice() && this.selectedState() === LARA_STATE,
  );
  public readonly showMrwFields = computed(() => !this.isLaraLocal() && this.hasAgencies());

  public readonly selectedAgency = computed(() => {
    const id = this.selectedAgencyId();
    return id === null ? null : (this.allAgencies().find((item) => item.id === id) ?? null);
  });

  public readonly filteredAgencies = computed<MrwAgencyOption[]>(() => {
    const state = this.selectedState();
    const rawQuery = this.agencyQuery().trim();
    const chosen = this.selectedAgency();
    const chosenLabel = chosen ? formatMrwAgencyLabel(chosen) : '';
    const query = rawQuery && rawQuery !== chosenLabel ? normalizeSearch(rawQuery) : '';

    return this.allAgencies()
      .filter((agency) => {
        if (state && agency.state !== state) {
          return false;
        }
        if (!query) {
          return true;
        }
        return (
          normalizeSearch(agency.name).includes(query) ||
          normalizeSearch(agency.code).includes(query) ||
          normalizeSearch(agency.address).includes(query) ||
          (!state && normalizeSearch(agency.state).includes(query))
        );
      })
      .map((agency) => ({
        agency,
        label: formatMrwAgencyLabel(agency),
        showState: !state,
      }));
  });

  constructor() {
    effect((onCleanup) => {
      const form = this.group();
      const applyState = (value: string) => {
        this.selectedState.set(value);
        if (this.localLaraNotice() && value === LARA_STATE) {
          this.selectedAgencyId.set(null);
          this.agencyQuery.set('');
          const current = form.getRawValue();
          if (current.address && current.address !== LARA_DELIVERY_ADDRESS) {
            this.savedNonLara = { address: current.address, city: current.city, zip: current.zip };
          }
          if (current.address !== LARA_DELIVERY_ADDRESS || current.city !== LARA_CITY || current.zip !== '') {
            form.patchValue({ city: LARA_CITY, zip: '', address: LARA_DELIVERY_ADDRESS });
          }
          return;
        }
        if (form.controls.address.value === LARA_DELIVERY_ADDRESS) {
          form.patchValue(this.savedNonLara ?? { address: '', city: '', zip: '' });
          this.savedNonLara = null;
        }
        const chosen = this.selectedAgency();
        if (chosen && value && chosen.state !== value) {
          this.selectedAgencyId.set(null);
          this.agencyQuery.set('');
          form.patchValue({ city: '', zip: '' });
        }
      };

      applyState(form.controls.state.value);
      this.customerPhone.set(form.controls.phone.value.trim());

      const stateSub = form.controls.state.valueChanges.subscribe(applyState);
      const phoneSub = form.controls.phone.valueChanges.subscribe((phone) =>
        this.customerPhone.set(phone.trim()),
      );
      onCleanup(() => {
        stateSub.unsubscribe();
        phoneSub.unsubscribe();
      });
    });

    effect(() => {
      const list = this.allAgencies();
      if (!list.length || this.selectedAgencyId() !== null || this.agencyQuery()) {
        return;
      }
      const { zip, address } = this.group().getRawValue();
      if (!zip) {
        return;
      }
      const match = list.find((item) => item.code === zip && address.includes(`(${item.code})`));
      if (match) {
        this.selectedAgencyId.set(match.id);
        this.agencyQuery.set(formatMrwAgencyLabel(match));
      }
    });
  }

  public onAgencyInput(event: Event): void {
    const value = (event.target as HTMLInputElement).value;
    this.agencyQuery.set(value);
    if (!value.trim()) {
      this.selectedAgencyId.set(null);
    }
  }

  public selectAgency(label: string): void {
    const match = this.allAgencies().find((item) => formatMrwAgencyLabel(item) === label);
    if (!match) {
      return;
    }
    this.selectedAgencyId.set(match.id);
    this.agencyQuery.set(formatMrwAgencyLabel(match));
    this.group().patchValue({
      state: match.state,
      city: formatMrwCity(match.name),
      zip: match.code,
      address: formatMrwAddress(match),
    });
    this.group().markAsDirty();
  }

  public syncAgencyInput(): void {
    const chosen = this.selectedAgency();
    if (chosen && this.agencyQuery().trim() === formatMrwAgencyLabel(chosen)) {
      return;
    }
    if (!chosen && this.agencyQuery().trim()) {
      const normalized = normalizeSearch(this.agencyQuery());
      const exact = this.filteredAgencies().find(
        (option) =>
          normalizeSearch(option.label) === normalized ||
          normalizeSearch(option.agency.code) === normalized,
      );
      if (exact) {
        this.selectAgency(exact.label);
        return;
      }
      this.agencyQuery.set('');
    }
  }

  public clearAgency(): void {
    this.selectedAgencyId.set(null);
    this.agencyQuery.set('');
    this.group().patchValue({ city: '', zip: '' });
  }
}
