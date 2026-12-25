import { Component, signal } from '@angular/core';
import { FormBuilder } from '@angular/forms';
import { TestBed } from '@angular/core/testing';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { of } from 'rxjs';
import { describe, expect, it } from 'vitest';
import { MrwAgency } from '../../../../core/model/venezuela.model';
import { ReferenceDataRepository } from '../../../../core/ports/reference-data.repository';
import { createCustomerDetailsForm } from '../../utils/customer-details.form';
import { CustomerDetailsFormComponent } from './customer-details-form.component';

const AGENCIES: MrwAgency[] = [
  { id: 1, code: '0101000', name: 'LOS CAOBOS', address: 'AV LIBERTADOR QUINTA MRW', state: 'Distrito Capital' },
  { id: 2, code: '1500100', name: 'CARRIZAL', address: 'KM 21 CARRETERA PANAMERICANA', state: 'Miranda' },
  { id: 3, code: '1400100', name: 'MÉRIDA CENTRO', address: 'AV 3 INDEPENDENCIA', state: 'Mérida' },
];

@Component({
  standalone: true,
  imports: [CustomerDetailsFormComponent],
  template: `<cs-customer-details-form [group]="form" />`,
})
class HostComponent {
  public readonly form = createCustomerDetailsForm(new FormBuilder());
  public readonly ready = signal(true);
}

describe('CustomerDetailsFormComponent (MRW agencies)', () => {
  const setup = async () => {
    TestBed.configureTestingModule({
      imports: [
        HostComponent,
        TranslocoTestingModule.forRoot({ langs: { en: {} }, translocoConfig: { availableLangs: ['en'], defaultLang: 'en' } }),
      ],
      providers: [
        {
          provide: ReferenceDataRepository,
          useValue: {
            listColors: () => of([]),
            listSizes: () => of([]),
            listGenders: () => of([]),
            listMrwAgencies: () => of(AGENCIES),
          },
        },
      ],
    });
    const fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const detailsComp = fixture.debugElement.children[0].componentInstance as CustomerDetailsFormComponent;
    return { fixture, host: fixture.componentInstance, detailsComp };
  };

  it('filters MRW agencies by the selected state and accent-insensitive query', async () => {
    const { fixture, host, detailsComp } = await setup();

    expect(detailsComp.filteredAgencies()).toHaveLength(3);

    host.form.controls.state.setValue('Miranda');
    fixture.detectChanges();
    expect(detailsComp.filteredAgencies().map((item) => item.agency.name)).toEqual(['CARRIZAL']);

    host.form.controls.state.setValue('');
    detailsComp.agencyQuery.set('merida');
    fixture.detectChanges();
    expect(detailsComp.filteredAgencies().map((item) => item.agency.name)).toEqual(['MÉRIDA CENTRO']);
  });

  it('autofills state, city, zip, and address and displays the branch code label when an MRW agency is selected', async () => {
    const { fixture, host, detailsComp } = await setup();

    expect(fixture.nativeElement.querySelector('input[formControlName="city"]')).toBeNull();
    expect(fixture.nativeElement.querySelector('input[formControlName="zip"]')).toBeNull();

    detailsComp.selectAgency('LOS CAOBOS (0101000)');
    fixture.detectChanges();

    expect(host.form.getRawValue()).toMatchObject({
      state: 'Distrito Capital',
      city: 'Los Caobos',
      zip: '0101000',
      address: 'Agencia MRW LOS CAOBOS (0101000) - AV LIBERTADOR QUINTA MRW',
    });
    expect(host.form.dirty).toBe(true);
    const badge = fixture.nativeElement.querySelector('.customer-details__agency-selected') as HTMLElement;
    expect(badge?.textContent).toContain('0101000');
  });

  it('allows entering a custom address without city, zip, or MRW agency', async () => {
    const { host, detailsComp } = await setup();

    host.form.setValue({
      email: 'ana@example.com',
      firstName: 'Ana',
      lastName: 'Pérez',
      phone: '04121234567',
      documentId: 'V12345678',
      state: 'Zulia',
      city: '',
      zip: '',
      address: 'Av. Bella Vista, Edif. Sol, Apto 4B',
      country: 'VE',
    });

    expect(detailsComp.selectedAgencyId()).toBeNull();
    expect(host.form.valid).toBe(true);
  });
});
