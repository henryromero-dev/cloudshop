import { ComponentFixture, TestBed } from '@angular/core/testing';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { beforeEach, describe, expect, it } from 'vitest';
import { OrderStatus } from '../../../../core/model/sales.model';
import { OrderProgressComponent } from './order-progress.component';

describe('OrderProgressComponent', () => {
  let fixture: ComponentFixture<OrderProgressComponent>;

  const show = (status: OrderStatus) => {
    fixture.componentRef.setInput('status', status);
    fixture.detectChanges();
  };
  const html = () => fixture.nativeElement as HTMLElement;
  const steps = () => Array.from(html().querySelectorAll('.order-progress__step'));

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [TranslocoTestingModule.forRoot({ langs: { en: {} }, translocoConfig: { availableLangs: ['en'], defaultLang: 'en' } })],
    });
    fixture = TestBed.createComponent(OrderProgressComponent);
  });

  it('shows the four steps of an order that goes well', () => {
    show(OrderStatus.Pending);

    expect(steps()).toHaveLength(4);
    expect(html().querySelector('ol')?.getAttribute('aria-label')).toBe('public.orders.progress');
  });

  it.each([
    [OrderStatus.Pending, [false, false, false, false], 0],
    [OrderStatus.Paid, [true, false, false, false], 1],
    [OrderStatus.Shipped, [true, true, false, false], 2],
    [OrderStatus.Delivered, [true, true, true, false], 3],
  ])('at %s fills the steps behind it and rings the current one', (status, done, current) => {
    show(status);

    expect(steps().map((step) => step.classList.contains('order-progress__step--done'))).toEqual(done);
    expect(steps().findIndex((step) => step.getAttribute('aria-current') === 'step')).toBe(current);
    expect(steps()[current].classList.contains('order-progress__step--current')).toBe(true);
  });

  it('names each step for screen readers, since the dots say nothing in words', () => {
    show(OrderStatus.Paid);

    expect(steps().map((step) => step.querySelector('.order-progress__label')?.textContent)).toEqual([
      'backoffice.order_status.pending',
      'backoffice.order_status.paid',
      'backoffice.order_status.shipped',
      'backoffice.order_status.delivered',
    ]);
    expect(html().querySelectorAll('.order-progress__dot[aria-hidden="true"]')).toHaveLength(4);
  });

  it('shows nothing for a cancelled order, which is not on the way anymore', () => {
    show(OrderStatus.Cancelled);

    expect(html().querySelector('ol')).toBeNull();
  });
});
