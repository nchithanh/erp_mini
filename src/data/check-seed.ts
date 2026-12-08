import { buildSeed } from './seed'

const state = buildSeed()
console.log(
  [
    `customers ${state.customers.length}`,
    `leads ${state.leads.length}`,
    `quotes ${state.quotations.length}`,
    `orders ${state.orders.length}`,
    `payments ${state.payments.length}`,
    `tasks ${state.tasks.length}`,
    `surveys ${state.surveys.length}`,
    `install ${state.installations.length}`,
    `ship ${state.shipments.length}`,
    `products ${state.products.length}`,
  ].join(' | '),
)
console.log('seed ok')
