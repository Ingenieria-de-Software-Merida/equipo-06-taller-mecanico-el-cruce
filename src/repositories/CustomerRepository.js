function cloneCustomer(customer) {
  return {
    ...customer,
    ...(customer.authorizedPeople
      ? { authorizedPeople: [...customer.authorizedPeople] }
      : {}),
  };
}

class CustomerRepository {
  constructor(initialCustomers = []) {
    this.customers = new Map(
      initialCustomers.map((customer) => [customer.id, cloneCustomer(customer)]),
    );
  }

  get(id) {
    const found = this.customers.get(Number(id));
    return found ? cloneCustomer(found) : undefined;
  }

  all() {
    return Array.from(this.customers.values(), cloneCustomer);
  }
}

module.exports = { CustomerRepository };