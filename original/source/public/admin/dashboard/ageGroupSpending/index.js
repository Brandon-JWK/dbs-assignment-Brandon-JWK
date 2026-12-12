window.addEventListener('DOMContentLoaded', function () {
    const token = localStorage.getItem("token");

    const form = document.querySelector("form");
    const tableBody = document.querySelector("table tbody");

    // Validate token presence before making any request
    if (!token) {
        console.error("Authentication token not found.");
        tableBody.innerHTML = `<tr><td colspan="3" style="color:red;">You must be logged in to view this data.</td></tr>`;
        return;
    }

    // Load initial age group spending data
    fetchAgeGroupSpending();

    // Attach form submission handler
    form.addEventListener("submit", handleFormSubmission);

    // Fetches age group spending data from the server with optional query parameters
    function fetchAgeGroupSpending(queryParams = "") {
        const url = queryParams
            ? `/dashboard/ageGroupSpending?${queryParams}`
            : `/dashboard/ageGroupSpending`;

        fetch(url, {
            headers: {
                Authorization: `Bearer ${token}`
            }
        })
            .then(res => res.json())
            .then(data => renderTable(data))
            .catch(err => {
                console.error("Fetch error:", err);
                tableBody.innerHTML = `<tr><td colspan="3" style="color:red;">Error loading data</td></tr>`;
            });
    }

    // Handles form submission, validates inputs, and fetches filtered data
    function handleFormSubmission(event) {
        event.preventDefault();

        const formData = new FormData(form);
        const params = new URLSearchParams();

        for (const [key, value] of formData.entries()) {
            const trimmedValue = value.trim();

            // Validate numeric fields if applicable
            if ((key === "minTotalSpending" || key === "minMemberSpending") && trimmedValue !== "") {
                const num = parseFloat(trimmedValue);
                if (isNaN(num) || num < 0) {
                    alert(`${key} must be a non-negative number`);
                    return;
                }
            }

            if (trimmedValue !== "") {
                params.append(key, trimmedValue);
            }
        }

        fetchAgeGroupSpending(params.toString());
    }

    // Renders the results into the table body
    function renderTable(data) {
        if (!Array.isArray(data) || data.length === 0) {
            tableBody.innerHTML = "<tr><td colspan='3'>No records found.</td></tr>";
            return;
        }

        let html = "";
        for (const row of data) {
            html += `
                <tr>
                    <td>${row.ageGroup}</td>
                    <td>${row.totalSpending}</td>
                    <td>${row.memberCount}</td>
                </tr>
            `;
        }

        tableBody.innerHTML = html;
    }
});