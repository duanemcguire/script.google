// Due & overdue Google Tasks, all lists, as a web page.

// Replace with your own long random string (30+ letters and digits).
const KEY = PropertiesService.getScriptProperties().getProperty('KEY');
function doGet(e) {
  if (!KEY || e.parameter.key !== KEY) {
    return HtmlService.createHtmlOutput('Not authorized.');
  }
  return HtmlService.createHtmlOutput(PAGE_.replace('__KEY__', JSON.stringify(KEY)))
    .setTitle('Due tasks')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL); // lets Obsidian embed it
}

function getTasks(key) {
  if (!KEY || key !== KEY) throw new Error('Not authorized');
  const today = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd');
  const result = [];
  let listPage;
  do {
    const lists = Tasks.Tasklists.list({ maxResults: 100, pageToken: listPage });
    (lists.items || []).forEach(list => {
      let page;
      do {
        const res = Tasks.Tasks.list(list.id, {
          maxResults: 100, showCompleted: false, showAssigned: true, pageToken: page
        });
        (res.items || []).forEach(t => {
          const due = t.due && t.due.slice(0, 10);
          if (due && due <= today && t.status !== 'completed') {
            result.push({ id: t.id, listId: list.id, title: t.title || '(no title)', list: list.title, due: due, late: due < today });
          }
        });
        page = res.nextPageToken;
      } while (page);
    });
    listPage = lists.nextPageToken;
  } while (listPage);
  return result.sort((a, b) => a.due.localeCompare(b.due) || a.list.localeCompare(b.list));
}

function setDone(key, listId, taskId, done) {
  if (!KEY || key !== KEY) throw new Error('Not authorized');
  Tasks.Tasks.patch(
    done ? { status: 'completed' } : { status: 'needsAction', completed: null },
    listId, taskId
  );
}

// Adds a task to the default list, due today.
function addTask(key, title) {
  if (!KEY || key !== KEY) throw new Error('Not authorized');
  title = String(title || '').trim();
  if (!title) throw new Error('Enter a task title.');
  const today = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd');
  Tasks.Tasks.insert({ title: title, due: today + 'T00:00:00.000Z' }, '@default');
}

// Run this once from the editor to grant permission and test.
function authorize() {
  console.log(getTasks(KEY));
}

function checkKey() {
  console.log('[' + KEY + ']');
}

const PAGE_ = `
<style>
  body { font: 15px/1.4 system-ui, sans-serif; margin: 12px; color: #1d2430; background: #fff; }
  ul { list-style: none; padding: 0; }
  li { padding: 8px 0; border-bottom: 1px solid #ddd; }
  small { display: block; color: #667; }
  .late small { color: #b3261e; }
  li { display: flex; gap: 10px; align-items: flex-start; }
  li input { width: 18px; height: 18px; margin: 2px 0 0; flex: none; }
  li.done div { text-decoration: line-through; opacity: .5; }
  button { font: inherit; padding: 4px 12px; }
  form { display: flex; gap: 8px; margin-bottom: 12px; }
  #title { font: inherit; flex: 1; min-width: 0; padding: 4px 8px; }
  @media (prefers-color-scheme: dark) {
    body { color: #e4e6eb; background: #1e1e1e; }
    li { border-color: #3a3a3a; }
    small { color: #9aa; }
    .late small { color: #ff8a80; }
  }
</style>
<form id="add">
  <input id="title" placeholder="Add a task for today" aria-label="New task, due today" maxlength="1024" autocomplete="off" required>
  <button id="addButton">Add</button>
</form>
<button onclick="load()">Refresh</button> <span id="status"></span>
<ul id="list"></ul>
<script>
  const KEY = __KEY__;
  const status = document.getElementById('status');
  const list = document.getElementById('list');
  function load() {
    status.textContent = 'Loading…';
    google.script.run
      .withSuccessHandler(show)
      .withFailureHandler(e => status.textContent = e.message)
      .getTasks(KEY);
  }
  function show(tasks) {
    status.textContent = tasks.length ? tasks.length + ' due' : 'Nothing due.';
    list.replaceChildren(...tasks.map(t => {
      const li = document.createElement('li');
      if (t.late) li.className = 'late';
      const info = document.createElement('small');
      info.textContent = t.list + ', ' + (t.late ? 'overdue since ' + t.due : 'due today');
      const box = document.createElement('input');
      box.type = 'checkbox';
      box.setAttribute('aria-label', 'Complete ' + t.title);
      box.onchange = () => toggle(t, box, li);
      const text = document.createElement('div');
      text.append(t.title, info);
      li.append(box, text);
      return li;
    }));
  }
  function toggle(t, box, li) {
    const done = box.checked;
    box.disabled = true;
    status.textContent = 'Saving…';
    google.script.run
      .withSuccessHandler(() => {
        box.disabled = false;
        li.classList.toggle('done', done);
        status.textContent = done ? 'Completed.' : 'Reopened.';
      })
      .withFailureHandler(e => {
        box.disabled = false;
        box.checked = !done;
        status.textContent = e.message;
      })
      .setDone(KEY, t.listId, t.id, done);
  }
  document.getElementById('add').addEventListener('submit', ev => {
    ev.preventDefault();
    const title = document.getElementById('title');
    const button = document.getElementById('addButton');
    if (!title.value.trim()) return;
    title.disabled = button.disabled = true;
    status.textContent = 'Adding…';
    const finish = () => {
      title.disabled = button.disabled = false;
      title.focus();
    };
    google.script.run
      .withSuccessHandler(() => {
        title.value = '';
        finish();
        load();
      })
      .withFailureHandler(e => {
        finish();
        status.textContent = e.message;
      })
      .addTask(KEY, title.value);
  });
  load();
  setInterval(load, 5 * 60 * 1000);
</script>`;