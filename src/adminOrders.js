export function normalizeAdminOrderPage(response, { page, pageSize, search, status }) {
  if (Array.isArray(response)) {
    const normalizedSearch = search.trim().toLocaleLowerCase();
    const normalizedStatus = status.trim();
    const filteredOrders = response.filter((order) => {
      const matchesStatus = !normalizedStatus || order.status === normalizedStatus;
      const matchesSearch = !normalizedSearch || [
        order.orderNumber,
        order.customerName,
        order.customerMobile,
      ].some((value) => String(value ?? '').toLocaleLowerCase().includes(normalizedSearch));
      return matchesStatus && matchesSearch;
    });
    const totalCount = filteredOrders.length;

    return {
      items: filteredOrders.slice((page - 1) * pageSize, page * pageSize),
      page,
      pageSize,
      totalCount,
      totalPages: Math.ceil(totalCount / pageSize),
    };
  }

  if (response && Array.isArray(response.items)) return response;

  throw new Error('Admin orders API returned an invalid response.');
}
