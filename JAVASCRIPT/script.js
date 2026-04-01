let allRepos = [];

// FETCH USER + REPOS
async function fetchUser() {
  const username = document.getElementById("username").value;
  const loading = document.getElementById("loading");

  if (!username) {
    alert("Enter username");
    return;
  }

  loading.innerText = "Loading...";

  try {
    // FETCH USER (NO TOKEN)
    const userRes = await fetch(`https://api.github.com/users/${username}`);

    if (!userRes.ok) throw new Error("User not found");

    const user = await userRes.json();

    // FETCH REPOS (NO TOKEN)
    const repoRes = await fetch(`https://api.github.com/users/${username}/repos`);

    allRepos = await repoRes.json();

    showProfile(user);
    showRepos();

  } catch (error) {
    alert(error.message);
  }

  loading.innerText = "";
}

// SHOW PROFILE
function showProfile(user) {
  document.getElementById("profile").innerHTML = `
    <div class="card">
      <img src="${user.avatar_url}" width="100">
      <h2>${user.name || user.login}</h2>
      <p>${user.bio || "No bio"}</p>
      <p>Followers: ${user.followers}</p>
      <p>Repos: ${user.public_repos}</p>
    </div>
  `;
}

// SHOW REPOS (SEARCH + SORT using HOF)
function showRepos() {
  let repos = [...allRepos];

  // SEARCH
  const search = document.getElementById("searchRepo").value.toLowerCase();
  repos = repos.filter(r => r.name.toLowerCase().includes(search));

  // SORT
  const sort = document.getElementById("sort").value;

  if (sort === "stars") {
    repos.sort((a, b) => b.stargazers_count - a.stargazers_count);
  }

  if (sort === "name") {
    repos.sort((a, b) => a.name.localeCompare(b.name));
  }

  // DISPLAY
  document.getElementById("repos").innerHTML = repos.map(r => `
    <div class="repo">
      <h3>${r.name}</h3>
      <p>⭐ ${r.stargazers_count}</p>
      <p>${r.language || "No language"}</p>
    </div>
  `).join("");
}