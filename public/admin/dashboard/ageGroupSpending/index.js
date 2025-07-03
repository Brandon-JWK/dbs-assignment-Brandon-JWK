window.addEventListener('DOMContentLoaded', function () {
    const token = localStorage.getItem("token");

    const form = document.querySelector("form");
    const tableBody = document.querySelector("table tbody");

    fetchAgeGroupSpending();

    form.addEventListener("submit", handleFormSubmission);

    function fetchAgeGroupSpending(queryParams = "") {
        const url = queryParams ? `/dashboard/ageGroupSpending?${queryParams}` : `/dashboard/ageGroupSpending`;

        fetch(url, {
            headers: {
                Authorization: `Bearer ${token}`
            }
        })
            .then(res => res.json())
            .then(data => renderTable(data))
            .catch(err => {
                console.error(err);
                tableBody.innerHTML = `<tr><td colspan="3" style="color:red;">Error loading data</td></tr>`;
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

        fetchAgeGroupSpending(params.toString());
    }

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