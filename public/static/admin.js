// グローバル変数
let currentTab = 'users';
let allUsers = [];
let allOrganizations = [];
let allRoles = [];
let allPermissions = [];
let adminUser = null;

// Axios インターセプター（ヘッダーにユーザー情報を追加）
axios.interceptors.request.use(config => {
    if (adminUser) {
        config.headers['X-User-Id'] = adminUser.id;
        config.headers['X-User-Role-Id'] = adminUser.role_id;
        config.headers['X-User-Role'] = adminUser.role_name || '';
    }
    return config;
}, error => {
    return Promise.reject(error);
});

// 初期化
document.addEventListener('DOMContentLoaded', () => {
    // ログイン状態チェック
    const storedAdmin = sessionStorage.getItem('adminUser') || localStorage.getItem('adminUser');
    if (storedAdmin) {
        adminUser = JSON.parse(storedAdmin);
        showAdminScreen();
    } else {
        showLoginScreen();
    }
    
    // ログインフォーム
    document.getElementById('admin-login-form').addEventListener('submit', handleLogin);
});

// ログイン画面表示
function showLoginScreen() {
    document.getElementById('login-screen').classList.remove('hidden');
    document.getElementById('admin-screen').classList.add('hidden');
}

// 管理画面表示
function showAdminScreen() {
    document.getElementById('login-screen').classList.add('hidden');
    document.getElementById('admin-screen').classList.remove('hidden');
    document.getElementById('admin-username-display').textContent = `ログイン中: ${adminUser.username} (${adminUser.role_display_name || (adminUser.role_name === 'super_admin' ? 'HCジャパン' : '代理店')})`;
    
    // 権限に基づいてタブを制御
    const permissions = adminUser.permissions || {};
    const isHCJapan = adminUser.role_name === 'super_admin'; // HCジャパンロール
    
    // 組織管理タブ: can_manage_organizations が必要
    const orgTab = document.getElementById('tab-organizations');
    if (orgTab) {
        if (permissions.can_manage_organizations) {
            orgTab.classList.remove('hidden');
        } else {
            orgTab.classList.add('hidden');
        }
    }
    
    // ロール管理タブ: HCジャパンロールのみ表示
    const roleTab = document.getElementById('tab-roles');
    if (roleTab) {
        if (isHCJapan) {
            roleTab.classList.remove('hidden');
        } else {
            roleTab.classList.add('hidden');
        }
    }
    
    // ユーザー管理タブ: can_manage_users が必要（常に表示）
    const userTab = document.getElementById('tab-users');
    if (userTab) {
        if (permissions.can_manage_users) {
            userTab.classList.remove('hidden');
        } else {
            userTab.classList.add('hidden');
        }
    }
    
    // デフォルトタブを表示（権限のある最初のタブ）
    if (permissions.can_manage_users) {
        showTab('users');
    } else if (permissions.can_manage_organizations) {
        showTab('organizations');
    } else if (permissions.can_manage_roles) {
        showTab('roles');
    }
    
    // データをロード
    if (permissions.can_manage_users) loadUsers();
    if (permissions.can_manage_organizations) loadOrganizations();
    if (permissions.can_manage_roles) loadRoles();
    loadPermissions();
}

// ログイン処理
async function handleLogin(e) {
    e.preventDefault();
    
    const username = document.getElementById('admin-username').value;
    const password = document.getElementById('admin-password').value;
    const errorDiv = document.getElementById('login-error');
    
    errorDiv.classList.add('hidden');
    
    try {
        const response = await axios.post('/api/admin/auth/login', { username, password });
        
        if (response.data.success) {
            adminUser = response.data.user;
            sessionStorage.setItem('adminUser', JSON.stringify(adminUser));
            localStorage.setItem('adminUser', JSON.stringify(adminUser)); // 別タブ用
            showAdminScreen();
        }
    } catch (error) {
        console.error('Login error:', error);
        errorDiv.textContent = error.response?.data?.error || 'ログインに失敗しました';
        errorDiv.classList.remove('hidden');
    }
}

// タブ切り替え
function showTab(tab) {
    currentTab = tab;
    
    // すべてのタブコンテンツを非表示
    document.querySelectorAll('.tab-content').forEach(el => el.classList.add('hidden'));
    document.querySelectorAll('.tab-button').forEach(el => {
        el.classList.remove('text-indigo-600', 'border-indigo-600');
        el.classList.add('text-gray-600', 'border-transparent');
    });
    
    // 選択されたタブを表示
    document.getElementById(`content-${tab}`).classList.remove('hidden');
    const tabButton = document.getElementById(`tab-${tab}`);
    tabButton.classList.remove('text-gray-600', 'border-transparent');
    tabButton.classList.add('text-indigo-600', 'border-indigo-600');
    
    // データをリロード
    if (tab === 'users') loadUsers();
    if (tab === 'organizations') loadOrganizations();
    if (tab === 'roles') loadRoles();
}

// ログアウト
function logout() {
    if (confirm('ログアウトしますか？')) {
        sessionStorage.removeItem('adminUser');
        localStorage.removeItem('adminUser'); // 別タブ用
        adminUser = null;
        showLoginScreen();
    }
}

// ==============================================
// ユーザー管理
// ==============================================

async function loadUsers() {
    try {
        const response = await axios.get('/api/admin/users');
        allUsers = response.data.users || [];
        renderUsersTable();
    } catch (error) {
        console.error('Error loading users:', error);
        alert('ユーザーの読み込みに失敗しました');
    }
}

function renderUsersTable() {
    const tbody = document.getElementById('users-table-body');
    tbody.innerHTML = '';
    
    if (allUsers.length === 0) {
        tbody.innerHTML = '<tr><td colspan="8" class="text-center py-4 text-gray-500">ユーザーが登録されていません</td></tr>';
        return;
    }
    
    allUsers.forEach(user => {
        const tr = document.createElement('tr');
        tr.className = 'hover:bg-gray-50';
        tr.innerHTML = `
            <td class="px-4 py-3 text-sm">${user.id}</td>
            <td class="px-4 py-3 text-sm font-semibold">${user.username}</td>
            <td class="px-4 py-3 text-sm">
                <span class="font-mono text-xs bg-gray-100 px-2 py-1 rounded">${user.password_plain || '********'}</span>
            </td>
            <td class="px-4 py-3 text-sm">${user.email || '-'}</td>
            <td class="px-4 py-3 text-sm">
                <span class="inline-block px-2 py-1 bg-indigo-100 text-indigo-800 rounded text-xs">
                    ${user.role_name || '-'}
                </span>
            </td>
            <td class="px-4 py-3 text-sm">${user.organization_names || '-'}</td>
            <td class="px-4 py-3 text-sm">
                <span class="inline-block px-2 py-1 ${user.status === 'active' ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-800'} rounded text-xs">
                    ${user.status === 'active' ? '有効' : '無効'}
                </span>
            </td>
            <td class="px-4 py-3 text-sm">
                <button onclick="editUser(${user.id})" class="text-blue-600 hover:text-blue-800 mr-2">
                    <i class="fas fa-edit"></i>
                </button>
                <button onclick="deleteUser(${user.id})" class="text-red-600 hover:text-red-800">
                    <i class="fas fa-trash"></i>
                </button>
            </td>
        `;
        tbody.appendChild(tr);
    });
}

async function showUserModal(userId = null) {
    // ロール一覧を取得
    if (allRoles.length === 0) {
        await loadRoles();
    }
    
    // 組織一覧を取得（権限に応じてフィルタ済み）
    if (allOrganizations.length === 0) {
        await loadOrganizations();
    }
    
    // ロールセレクトボックスを更新
    const roleSelect = document.getElementById('user-role');
    roleSelect.innerHTML = '<option value="">選択してください</option>';
    
    // 代理店ロールの場合はスタッフと閲覧者のみ選択可能
    const isAgency = adminUser && adminUser.role_name === 'admin'; // 代理店
    
    allRoles.forEach(role => {
        // 代理店の場合はスタッフと閲覧者のみ表示
        if (isAgency && (role.name !== 'staff' && role.name !== 'viewer')) {
            return; // HCジャパンと代理店は表示しない
        }
        roleSelect.innerHTML += `<option value="${role.id}">${role.display_name}</option>`;
    });
    
    // 組織チェックボックスを更新（管理者は自組織のみ表示される）
    const orgDiv = document.getElementById('user-organizations');
    orgDiv.innerHTML = '';
    
    if (allOrganizations.length === 0) {
        orgDiv.innerHTML = '<p class="text-sm text-gray-500">選択可能な組織がありません</p>';
    } else {
        // 代理店ロールの場合は組織選択を無効化し、自組織のみ表示
        if (isAgency && !userId) {
            // 新規作成時: 代理店の組織のみ表示（チェックボックスは非表示）
            const adminOrgIds = (adminUser.organizations || []).map(org => org.id);
            const adminOrgs = allOrganizations.filter(org => adminOrgIds.includes(org.id));
            
            if (adminOrgs.length > 0) {
                orgDiv.innerHTML = `
                    <div class="bg-blue-50 border border-blue-200 p-3 rounded">
                        <p class="text-sm text-blue-800 mb-2">
                            <i class="fas fa-info-circle mr-2"></i>
                            所属組織: <strong>${adminOrgs.map(o => o.name).join(', ')}</strong>
                        </p>
                        <p class="text-xs text-blue-600">
                            ※代理店ロールでは自組織のユーザーのみ作成できます
                        </p>
                    </div>
                `;
                // 隠しinputで組織IDを保持
                adminOrgs.forEach(org => {
                    orgDiv.innerHTML += `<input type="hidden" name="user-org" value="${org.id}">`;
                });
            }
        } else {
            // HCジャパンロールまたは編集時は通常のチェックボックス表示
            allOrganizations.forEach(org => {
                const disabled = isAgency ? 'disabled' : '';
                orgDiv.innerHTML += `
                    <label class="flex items-center gap-2">
                        <input type="checkbox" name="user-org" value="${org.id}" class="rounded" ${disabled}>
                        <span class="text-sm">${org.name}</span>
                    </label>
                `;
            });
        }
    }
    
    // モーダルタイトルとフォームをリセット
    if (userId) {
        document.getElementById('user-modal-title').textContent = 'ユーザー編集';
        document.getElementById('password-required').classList.add('hidden');
        document.getElementById('password-hint').classList.remove('hidden');
        document.getElementById('user-password').removeAttribute('required');
        
        // ユーザー情報を取得してフォームに設定
        const user = allUsers.find(u => u.id === userId);
        if (user) {
            document.getElementById('user-id').value = user.id;
            document.getElementById('user-username').value = user.username;
            document.getElementById('user-email').value = user.email || '';
            document.getElementById('user-role').value = user.role_id || '';
            document.getElementById('user-company').value = user.company_name || '';
            document.getElementById('user-status').value = user.status || 'active';
            
            // 所属組織をチェック
            const userOrgIds = user.organization_ids 
                ? user.organization_ids.split(',').map(id => parseInt(id.trim()))
                : [];
            
            document.querySelectorAll('input[name="user-org"]').forEach(checkbox => {
                checkbox.checked = userOrgIds.includes(parseInt(checkbox.value));
                // 代理店ロールの場合は組織変更を無効化
                if (isAgency) {
                    checkbox.disabled = true;
                }
            });
        }
    } else {
        document.getElementById('user-modal-title').textContent = '新規ユーザー作成';
        document.getElementById('password-required').classList.remove('hidden');
        document.getElementById('password-hint').classList.add('hidden');
        document.getElementById('user-password').setAttribute('required', 'required');
        document.getElementById('user-form').reset();
        document.getElementById('user-id').value = '';
        
        // 新規作成時: 管理者の場合は自組織を自動選択
        if (adminUser && adminUser.permissions && !adminUser.permissions.can_view_all_data) {
            // 管理者の組織を自動選択
            const adminOrgIds = (adminUser.organizations || []).map(org => org.id);
            document.querySelectorAll('input[name="user-org"]').forEach(checkbox => {
                if (adminOrgIds.includes(parseInt(checkbox.value))) {
                    checkbox.checked = true;
                }
            });
        }
    }
    
    document.getElementById('user-modal').classList.remove('hidden');
}

function closeUserModal() {
    document.getElementById('user-modal').classList.add('hidden');
    document.getElementById('user-form').reset();
}

document.getElementById('user-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    
    const userId = document.getElementById('user-id').value;
    const username = document.getElementById('user-username').value;
    const password = document.getElementById('user-password').value;
    const email = document.getElementById('user-email').value;
    const roleId = document.getElementById('user-role').value;
    const companyName = document.getElementById('user-company').value;
    const status = document.getElementById('user-status').value;
    
    // 所属組織を取得
    const organizationIds = Array.from(document.querySelectorAll('input[name="user-org"]:checked'))
        .map(cb => parseInt(cb.value));
    
    const data = {
        username,
        password,
        email,
        role_id: parseInt(roleId),
        company_name: companyName,
        status,
        organization_ids: organizationIds
    };
    
    try {
        if (userId) {
            // 更新
            await axios.put(`/api/admin/users/${userId}`, data);
            alert('ユーザーを更新しました');
        } else {
            // 新規作成
            const response = await axios.post('/api/admin/users', data);
            console.log('User created:', response.data);
            alert('ユーザーを作成しました');
        }
        closeUserModal();
        loadUsers();
    } catch (error) {
        console.error('Error saving user:', error);
        console.error('Error response:', error.response);
        const errorMessage = error.response?.data?.details || error.response?.data?.error || error.message;
        alert('ユーザーの保存に失敗しました: ' + errorMessage);
    }
});

async function editUser(userId) {
    showUserModal(userId);
}

async function deleteUser(userId) {
    const user = allUsers.find(u => u.id === userId);
    if (!user) return;
    
    if (confirm(`ユーザー「${user.username}」を削除しますか？`)) {
        try {
            await axios.delete(`/api/admin/users/${userId}`);
            alert('ユーザーを削除しました');
            loadUsers();
        } catch (error) {
            console.error('Error deleting user:', error);
            alert('ユーザーの削除に失敗しました');
        }
    }
}

// ==============================================
// 組織管理
// ==============================================

async function loadOrganizations() {
    try {
        const response = await axios.get('/api/admin/organizations');
        allOrganizations = response.data.organizations || [];
        renderOrganizationsTable();
    } catch (error) {
        console.error('Error loading organizations:', error);
        alert('組織の読み込みに失敗しました');
    }
}

function renderOrganizationsTable() {
    const tbody = document.getElementById('organizations-table-body');
    tbody.innerHTML = '';
    
    if (allOrganizations.length === 0) {
        tbody.innerHTML = '<tr><td colspan="6" class="text-center py-4 text-gray-500">組織が登録されていません</td></tr>';
        return;
    }
    
    allOrganizations.forEach(org => {
        const tr = document.createElement('tr');
        tr.className = 'hover:bg-gray-50';
        tr.innerHTML = `
            <td class="px-4 py-3 text-sm">${org.id}</td>
            <td class="px-4 py-3 text-sm font-semibold">${org.name}</td>
            <td class="px-4 py-3 text-sm">${org.parent_name || '-'}</td>
            <td class="px-4 py-3 text-sm">
                <button onclick="showOrgMembersModal(${org.id})" class="text-indigo-600 hover:underline">
                    ${org.member_count || 0} 名
                </button>
            </td>
            <td class="px-4 py-3 text-sm">${org.description || '-'}</td>
            <td class="px-4 py-3 text-sm">
                <button onclick="showOrgMembersModal(${org.id})" class="text-green-600 hover:text-green-800 mr-2" title="メンバー管理">
                    <i class="fas fa-users"></i>
                </button>
                <button onclick="editOrganization(${org.id})" class="text-blue-600 hover:text-blue-800 mr-2">
                    <i class="fas fa-edit"></i>
                </button>
                <button onclick="deleteOrganization(${org.id})" class="text-red-600 hover:text-red-800">
                    <i class="fas fa-trash"></i>
                </button>
            </td>
        `;
        tbody.appendChild(tr);
    });
}

async function showOrganizationModal(orgId = null) {
    // 親組織セレクトボックスを更新
    const parentSelect = document.getElementById('organization-parent');
    parentSelect.innerHTML = '<option value="">なし（最上位組織）</option>';
    allOrganizations.forEach(org => {
        if (!orgId || org.id !== orgId) { // 自分自身は除外
            parentSelect.innerHTML += `<option value="${org.id}">${org.name}</option>`;
        }
    });
    
    // モーダルタイトルとフォームをリセット
    if (orgId) {
        document.getElementById('organization-modal-title').textContent = '組織編集';
        
        // 組織情報を取得してフォームに設定
        const org = allOrganizations.find(o => o.id === orgId);
        if (org) {
            document.getElementById('organization-id').value = org.id;
            document.getElementById('organization-name').value = org.name;
            document.getElementById('organization-parent').value = org.parent_id || '';
            document.getElementById('organization-description').value = org.description || '';
        }
    } else {
        document.getElementById('organization-modal-title').textContent = '新規組織作成';
        document.getElementById('organization-form').reset();
        document.getElementById('organization-id').value = '';
    }
    
    document.getElementById('organization-modal').classList.remove('hidden');
}

function closeOrganizationModal() {
    document.getElementById('organization-modal').classList.add('hidden');
    document.getElementById('organization-form').reset();
}

document.getElementById('organization-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    
    const orgId = document.getElementById('organization-id').value;
    const name = document.getElementById('organization-name').value;
    const parentId = document.getElementById('organization-parent').value;
    const description = document.getElementById('organization-description').value;
    
    const data = {
        name,
        parent_id: parentId ? parseInt(parentId) : null,
        description
    };
    
    try {
        if (orgId) {
            // 更新
            await axios.put(`/api/admin/organizations/${orgId}`, data);
            alert('組織を更新しました');
        } else {
            // 新規作成
            await axios.post('/api/admin/organizations', data);
            alert('組織を作成しました');
        }
        closeOrganizationModal();
        loadOrganizations();
    } catch (error) {
        console.error('Error saving organization:', error);
        alert('組織の保存に失敗しました: ' + (error.response?.data?.error || error.message));
    }
});

async function editOrganization(orgId) {
    showOrganizationModal(orgId);
}

async function deleteOrganization(orgId) {
    const org = allOrganizations.find(o => o.id === orgId);
    if (!org) return;
    
    if (confirm(`組織「${org.name}」を削除しますか？\n※所属メンバーも削除されます`)) {
        try {
            await axios.delete(`/api/admin/organizations/${orgId}`);
            alert('組織を削除しました');
            loadOrganizations();
        } catch (error) {
            console.error('Error deleting organization:', error);
            alert('組織の削除に失敗しました');
        }
    }
}

// 組織メンバー管理モーダル
let orgMembersData = { allUsers: [], members: [] };

async function showOrgMembersModal(orgId) {
    const org = allOrganizations.find(o => o.id === orgId);
    if (!org) return;
    
    document.getElementById('org-members-title').textContent = `「${org.name}」のメンバー管理`;
    document.getElementById('org-members-org-id').value = orgId;
    
    try {
        // すべてのユーザーを取得
        const allUsersResponse = await axios.get('/api/admin/users');
        orgMembersData.allUsers = allUsersResponse.data.users || [];
        
        // 組織のメンバーを取得
        const membersResponse = await axios.get(`/api/admin/organizations/${orgId}/members`);
        orgMembersData.members = membersResponse.data.members || [];
        
        renderOrgMemberLists();
        document.getElementById('org-members-modal').classList.remove('hidden');
    } catch (error) {
        console.error('Error loading org members:', error);
        alert('メンバー情報の読み込みに失敗しました');
    }
}

function renderOrgMemberLists() {
    const memberIds = orgMembersData.members.map(m => m.id);
    
    // すべてのユーザー（メンバー以外）
    const allUsersList = document.getElementById('all-users-list');
    allUsersList.innerHTML = '';
    orgMembersData.allUsers.filter(u => !memberIds.includes(u.id)).forEach(user => {
        const div = document.createElement('div');
        div.className = 'p-2 hover:bg-gray-100 rounded cursor-pointer';
        div.innerHTML = `
            <label class="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" name="all-user-checkbox" value="${user.id}" class="rounded">
                <span class="text-sm">${user.username} (${user.email || 'メールなし'})</span>
            </label>
        `;
        allUsersList.appendChild(div);
    });
    
    // 組織のメンバー
    const orgMembersList = document.getElementById('org-members-list');
    orgMembersList.innerHTML = '';
    orgMembersData.members.forEach(member => {
        const div = document.createElement('div');
        div.className = 'p-2 hover:bg-gray-100 rounded cursor-pointer';
        div.innerHTML = `
            <label class="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" name="member-checkbox" value="${member.id}" class="rounded">
                <span class="text-sm">${member.username} (${member.role_name || 'ロールなし'})</span>
            </label>
        `;
        orgMembersList.appendChild(div);
    });
}

async function addSelectedUsers() {
    const orgId = document.getElementById('org-members-org-id').value;
    const selectedUserIds = Array.from(document.querySelectorAll('input[name="all-user-checkbox"]:checked'))
        .map(cb => parseInt(cb.value));
    
    if (selectedUserIds.length === 0) {
        alert('追加するユーザーを選択してください');
        return;
    }
    
    try {
        await axios.post(`/api/admin/organizations/${orgId}/members`, { user_ids: selectedUserIds });
        alert(`${selectedUserIds.length}名のユーザーを追加しました`);
        // リロード
        showOrgMembersModal(parseInt(orgId));
        loadOrganizations(); // メンバー数を更新
    } catch (error) {
        console.error('Error adding members:', error);
        alert('メンバーの追加に失敗しました');
    }
}

async function removeSelectedMembers() {
    const orgId = document.getElementById('org-members-org-id').value;
    const selectedMemberIds = Array.from(document.querySelectorAll('input[name="member-checkbox"]:checked'))
        .map(cb => parseInt(cb.value));
    
    if (selectedMemberIds.length === 0) {
        alert('削除するメンバーを選択してください');
        return;
    }
    
    if (!confirm(`${selectedMemberIds.length}名のメンバーを組織から削除しますか？`)) {
        return;
    }
    
    try {
        for (const userId of selectedMemberIds) {
            await axios.delete(`/api/admin/organizations/${orgId}/members/${userId}`);
        }
        alert(`${selectedMemberIds.length}名のメンバーを削除しました`);
        // リロード
        showOrgMembersModal(parseInt(orgId));
        loadOrganizations(); // メンバー数を更新
    } catch (error) {
        console.error('Error removing members:', error);
        alert('メンバーの削除に失敗しました');
    }
}

function closeOrgMembersModal() {
    document.getElementById('org-members-modal').classList.add('hidden');
}

// ==============================================
// ロール・権限管理
// ==============================================

async function loadRoles() {
    try {
        const response = await axios.get('/api/admin/roles');
        allRoles = response.data.roles || [];
        renderRolesTable();
    } catch (error) {
        console.error('Error loading roles:', error);
        alert('ロールの読み込みに失敗しました');
    }
}

function renderRolesTable() {
    const tbody = document.getElementById('roles-table-body');
    tbody.innerHTML = '';
    
    if (allRoles.length === 0) {
        tbody.innerHTML = '<tr><td colspan="6" class="text-center py-4 text-gray-500">ロールが登録されていません</td></tr>';
        return;
    }
    
    allRoles.forEach(role => {
        const tr = document.createElement('tr');
        tr.className = 'hover:bg-gray-50';
        tr.innerHTML = `
            <td class="px-4 py-3 text-sm">${role.id}</td>
            <td class="px-4 py-3 text-sm font-mono text-xs">${role.name}</td>
            <td class="px-4 py-3 text-sm font-semibold">${role.display_name}</td>
            <td class="px-4 py-3 text-sm">${role.description || '-'}</td>
            <td class="px-4 py-3 text-sm">${role.user_count || 0} 名</td>
            <td class="px-4 py-3 text-sm">
                <button onclick="showRolePermissionsModal(${role.id})" class="text-green-600 hover:text-green-800 mr-2" title="権限管理">
                    <i class="fas fa-key"></i>
                </button>
                <button onclick="editRole(${role.id})" class="text-blue-600 hover:text-blue-800 mr-2">
                    <i class="fas fa-edit"></i>
                </button>
                <button onclick="deleteRole(${role.id})" class="text-red-600 hover:text-red-800">
                    <i class="fas fa-trash"></i>
                </button>
            </td>
        `;
        tbody.appendChild(tr);
    });
}

async function showRoleModal(roleId = null) {
    // モーダルタイトルとフォームをリセット
    if (roleId) {
        document.getElementById('role-modal-title').textContent = 'ロール編集';
        
        // ロール情報を取得してフォームに設定
        const role = allRoles.find(r => r.id === roleId);
        if (role) {
            document.getElementById('role-id').value = role.id;
            document.getElementById('role-name').value = role.name;
            document.getElementById('role-display-name').value = role.display_name;
            document.getElementById('role-description').value = role.description || '';
            
            // 権限フラグを設定
            document.getElementById('role-mask-other-org').checked = role.mask_other_org_customers === 1;
            document.getElementById('role-can-manage-users').checked = role.can_manage_users === 1;
            document.getElementById('role-can-manage-roles').checked = role.can_manage_roles === 1;
            document.getElementById('role-can-manage-orgs').checked = role.can_manage_organizations === 1;
            document.getElementById('role-can-view-all').checked = role.can_view_all_data === 1;
        }
    } else {
        document.getElementById('role-modal-title').textContent = '新規ロール作成';
        document.getElementById('role-form').reset();
        document.getElementById('role-id').value = '';
        
        // デフォルト値を設定
        document.getElementById('role-mask-other-org').checked = true; // デフォルトはマスク有効
        document.getElementById('role-can-manage-users').checked = false;
        document.getElementById('role-can-manage-roles').checked = false;
        document.getElementById('role-can-manage-orgs').checked = false;
        document.getElementById('role-can-view-all').checked = false;
    }
    
    document.getElementById('role-modal').classList.remove('hidden');
}

function closeRoleModal() {
    document.getElementById('role-modal').classList.add('hidden');
    document.getElementById('role-form').reset();
}

document.getElementById('role-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    
    const roleId = document.getElementById('role-id').value;
    const name = document.getElementById('role-name').value;
    const displayName = document.getElementById('role-display-name').value;
    const description = document.getElementById('role-description').value;
    
    // 権限フラグを取得
    const maskOtherOrg = document.getElementById('role-mask-other-org').checked ? 1 : 0;
    const canManageUsers = document.getElementById('role-can-manage-users').checked ? 1 : 0;
    const canManageRoles = document.getElementById('role-can-manage-roles').checked ? 1 : 0;
    const canManageOrgs = document.getElementById('role-can-manage-orgs').checked ? 1 : 0;
    const canViewAll = document.getElementById('role-can-view-all').checked ? 1 : 0;
    
    const data = { 
        name, 
        display_name: displayName, 
        description,
        mask_other_org_customers: maskOtherOrg,
        can_manage_users: canManageUsers,
        can_manage_roles: canManageRoles,
        can_manage_organizations: canManageOrgs,
        can_view_all_data: canViewAll
    };
    
    try {
        if (roleId) {
            // 更新
            await axios.put(`/api/admin/roles/${roleId}`, data);
            alert('ロールを更新しました');
        } else {
            // 新規作成
            await axios.post('/api/admin/roles', data);
            alert('ロールを作成しました');
        }
        closeRoleModal();
        loadRoles();
    } catch (error) {
        console.error('Error saving role:', error);
        alert('ロールの保存に失敗しました: ' + (error.response?.data?.error || error.message));
    }
});

async function editRole(roleId) {
    showRoleModal(roleId);
}

async function deleteRole(roleId) {
    const role = allRoles.find(r => r.id === roleId);
    if (!role) return;
    
    if (confirm(`ロール「${role.display_name}」を削除しますか？`)) {
        try {
            await axios.delete(`/api/admin/roles/${roleId}`);
            alert('ロールを削除しました');
            loadRoles();
        } catch (error) {
            console.error('Error deleting role:', error);
            alert('ロールの削除に失敗しました');
        }
    }
}

// ロール権限管理モーダル
async function showRolePermissionsModal(roleId) {
    const role = allRoles.find(r => r.id === roleId);
    if (!role) return;
    
    document.getElementById('role-permissions-title').textContent = `「${role.display_name}」の権限設定`;
    document.getElementById('role-permissions-role-id').value = roleId;
    
    try {
        const response = await axios.get(`/api/admin/roles/${roleId}/permissions`);
        const permissions = response.data.permissions || [];
        
        renderPermissionsList(permissions);
        document.getElementById('role-permissions-modal').classList.remove('hidden');
    } catch (error) {
        console.error('Error loading role permissions:', error);
        alert('権限情報の読み込みに失敗しました');
    }
}

function renderPermissionsList(permissions) {
    const container = document.getElementById('permissions-list');
    container.innerHTML = '';
    
    // リソースごとにグループ化
    const groupedPermissions = {};
    permissions.forEach(perm => {
        if (!groupedPermissions[perm.resource]) {
            groupedPermissions[perm.resource] = [];
        }
        groupedPermissions[perm.resource].push(perm);
    });
    
    // リソース名の日本語マップ
    const resourceNames = {
        'customers': '顧客管理',
        'air_conditioners': 'エアコン管理',
        'measurements': '測定データ',
        'quotes': '見積書・提案書',
        'reports': 'レポート',
        'users': 'ユーザー管理',
        'settings': 'システム設定'
    };
    
    Object.keys(groupedPermissions).sort().forEach(resource => {
        const div = document.createElement('div');
        div.className = 'border rounded p-4';
        
        const resourceName = resourceNames[resource] || resource;
        let html = `<h4 class="font-semibold mb-3">${resourceName}</h4><div class="space-y-2">`;
        
        groupedPermissions[resource].forEach(perm => {
            html += `
                <label class="flex items-center gap-2">
                    <input type="checkbox" name="permission-checkbox" value="${perm.id}" 
                        ${perm.granted ? 'checked' : ''} class="rounded">
                    <span class="text-sm">${perm.display_name}</span>
                    <span class="text-xs text-gray-500">(${perm.action})</span>
                </label>
            `;
        });
        
        html += '</div>';
        div.innerHTML = html;
        container.appendChild(div);
    });
}

async function saveRolePermissions() {
    const roleId = document.getElementById('role-permissions-role-id').value;
    const permissionIds = Array.from(document.querySelectorAll('input[name="permission-checkbox"]:checked'))
        .map(cb => parseInt(cb.value));
    
    try {
        await axios.post(`/api/admin/roles/${roleId}/permissions`, { permission_ids: permissionIds });
        alert('権限を保存しました');
        closeRolePermissionsModal();
    } catch (error) {
        console.error('Error saving role permissions:', error);
        alert('権限の保存に失敗しました');
    }
}

function closeRolePermissionsModal() {
    document.getElementById('role-permissions-modal').classList.add('hidden');
}

async function loadPermissions() {
    try {
        const response = await axios.get('/api/admin/permissions');
        allPermissions = response.data.permissions || [];
    } catch (error) {
        console.error('Error loading permissions:', error);
    }
}

// パスワード自動生成
function generatePassword() {
    const length = 12;
    const charset = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@#$%^&*';
    let password = '';
    
    // 各種文字を最低1つ含める
    password += 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.charAt(Math.floor(Math.random() * 26));
    password += 'abcdefghijklmnopqrstuvwxyz'.charAt(Math.floor(Math.random() * 26));
    password += '0123456789'.charAt(Math.floor(Math.random() * 10));
    password += '!@#$%^&*'.charAt(Math.floor(Math.random() * 8));
    
    // 残りをランダムに生成
    for (let i = password.length; i < length; i++) {
        password += charset.charAt(Math.floor(Math.random() * charset.length));
    }
    
    // シャッフル
    password = password.split('').sort(() => Math.random() - 0.5).join('');
    
    // 入力欄に設定
    document.getElementById('user-password').value = password;
    
    // コピー機能（オプション）
    if (navigator.clipboard) {
        navigator.clipboard.writeText(password).then(() => {
            alert(`パスワードを生成しました: ${password}\n（クリップボードにコピーしました）`);
        }).catch(() => {
            alert(`パスワードを生成しました: ${password}`);
        });
    } else {
        alert(`パスワードを生成しました: ${password}`);
    }
}
