window.addEventListener('DOMContentLoaded', function () {
    const token = localStorage.getItem("token");

    const form = document.querySelector("form");
    const tableBody = document.querySelector("table tbody");

    fetchTopSellingProducts();

    form.addEventListener("submit", handleFormSubmission);

    function fetchTopSellingProducts(queryParams = "") {
        const url = queryParams ? `/dashboard/topSellingProducts?${queryParams}` : `/dashboard/topSellingProducts`;

        fetch(url, {
            headers: {
                Authorization: `Bearer ${token}`
            }
        })
            .then(res => res.json())
            .then(data => renderTable(data))
            .catch(err => {
                console.error(err);
                tableBody.innerHTML = `<tr><td colspan="5" style="color:red;">Error loading data</td></tr>`;
            });
    }

    function handleFormSubmission(event) {
        event.preventDefault();

        const formData = new FormData(form);
        const params = new URLSearchParams();

        for (const [key, value] of formData.entries()) {
            if (value.trim() !== "") {
                params.append(key, value.trim());
            }
        }

        fetchTopSellingProducts(params.toString());
    }

    function renderTable(data) {
        if (!Array.isArray(data) || data.length === 0) {
            tableBody.innerHTML = "<tr><td colspan='5'>No records found.</td></tr>";
            return;
        }

        let html = "";
        for (const row of data) {
            html += `
                <tr>
                    <td>${row.productId}</td>
                    <td>${row.name}</td>
                    <td>${row.productType}</td>
                    <td>${row.totalUnitsSold}</td>
                    <td>${row.totalRevenue}</td>
                </tr>
            `;
        }

        tableBody.innerHTML = html;
    }
});