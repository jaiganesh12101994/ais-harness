/** Copy for the Memory settings page. */
export const en = {
  'nav': 'Memory',
  'intro': 'AIS remembers these notes in every new chat. It saves one when you say “remember that…” or share a lasting preference. Notes are stored on this computer and sent to the model you chat with.',
  'enabled': 'Use memory',
  'enabledHint': 'Turning this off keeps your notes but stops using them.',
  'add': 'Add note',
  'addPlaceholder': 'For example: I prefer short answers.',
  'empty': 'No notes yet.',
  'everywhere': 'Every project',
  'edit': 'Edit note',
  'delete': 'Delete note',
  'save': 'Save',
  'cancel': 'Cancel',
  'failed.load': 'Could not load the notes. Close Settings and open this page again.',
  'failed.save': 'Could not save the note. Try again.',
  'failed.full': 'You have reached 200 notes. Delete one before adding another.',
  'failed.remove': 'Could not delete the note. Try again.',
}

type Copy = Record<keyof typeof en, string>

/** Chinese copy. */
export const zh: Copy = {
  'nav': '记忆',
  'intro': 'AIS 会在每个新对话中记住这些笔记。当您说“记住……”或提到长期偏好时，它会保存一条。笔记存储在此电脑上，并会发送给您使用的模型。',
  'enabled': '使用记忆',
  'enabledHint': '关闭后会保留笔记，但不再使用。',
  'add': '添加笔记',
  'addPlaceholder': '例如：我喜欢简短的回答。',
  'empty': '还没有笔记。',
  'everywhere': '所有项目',
  'edit': '编辑笔记',
  'delete': '删除笔记',
  'save': '保存',
  'cancel': '取消',
  'failed.load': '无法加载笔记。请关闭设置后重新打开此页面。',
  'failed.save': '无法保存笔记，请重试。',
  'failed.full': '笔记已达 200 条。请先删除一条再添加。',
  'failed.remove': '无法删除笔记，请重试。',
}

/** Japanese copy. */
export const ja: Copy = {
  'nav': 'メモリ',
  'intro': 'AIS は新しいチャットのたびにこれらのメモを思い出します。「覚えておいて」と伝えたり、継続的な好みを話したりすると保存されます。メモはこのコンピューターに保存され、チャット相手のモデルに送信されます。',
  'enabled': 'メモリを使用',
  'enabledHint': 'オフにするとメモは残りますが、使用されません。',
  'add': 'メモを追加',
  'addPlaceholder': '例: 短い回答が好みです。',
  'empty': 'メモはまだありません。',
  'everywhere': 'すべてのプロジェクト',
  'edit': 'メモを編集',
  'delete': 'メモを削除',
  'save': '保存',
  'cancel': 'キャンセル',
  'failed.load': 'メモを読み込めませんでした。設定を閉じて、このページをもう一度開いてください。',
  'failed.save': 'メモを保存できませんでした。もう一度お試しください。',
  'failed.full': 'メモが 200 件に達しました。追加する前に 1 件削除してください。',
  'failed.remove': 'メモを削除できませんでした。もう一度お試しください。',
}

/** Spanish copy. */
export const es: Copy = {
  'nav': 'Memoria',
  'intro': 'AIS recuerda estas notas en cada chat nuevo. Guarda una cuando usted dice «recuerda que…» o comparte una preferencia duradera. Las notas se guardan en este equipo y se envían al modelo con el que chatea.',
  'enabled': 'Usar memoria',
  'enabledHint': 'Al desactivarla, las notas se conservan pero dejan de usarse.',
  'add': 'Añadir nota',
  'addPlaceholder': 'Por ejemplo: Prefiero respuestas cortas.',
  'empty': 'Aún no hay notas.',
  'everywhere': 'Todos los proyectos',
  'edit': 'Editar nota',
  'delete': 'Eliminar nota',
  'save': 'Guardar',
  'cancel': 'Cancelar',
  'failed.load': 'No se pudieron cargar las notas. Cierre Configuración y vuelva a abrir esta página.',
  'failed.save': 'No se pudo guardar la nota. Inténtelo de nuevo.',
  'failed.full': 'Ha alcanzado las 200 notas. Elimine una antes de añadir otra.',
  'failed.remove': 'No se pudo eliminar la nota. Inténtelo de nuevo.',
}

/** French copy. */
export const fr: Copy = {
  'nav': 'Mémoire',
  'intro': 'AIS se souvient de ces notes dans chaque nouveau chat. Il en enregistre une quand vous dites « souviens-toi que… » ou exprimez une préférence durable. Les notes sont stockées sur cet ordinateur et envoyées au modèle avec lequel vous discutez.',
  'enabled': 'Utiliser la mémoire',
  'enabledHint': 'Si vous la désactivez, vos notes sont conservées mais ne sont plus utilisées.',
  'add': 'Ajouter une note',
  'addPlaceholder': 'Par exemple : Je préfère les réponses courtes.',
  'empty': 'Aucune note pour le moment.',
  'everywhere': 'Tous les projets',
  'edit': 'Modifier la note',
  'delete': 'Supprimer la note',
  'save': 'Enregistrer',
  'cancel': 'Annuler',
  'failed.load': 'Impossible de charger les notes. Fermez les paramètres et rouvrez cette page.',
  'failed.save': 'Impossible d’enregistrer la note. Réessayez.',
  'failed.full': 'Vous avez atteint 200 notes. Supprimez-en une avant d’en ajouter.',
  'failed.remove': 'Impossible de supprimer la note. Réessayez.',
}

/** German copy. */
export const de: Copy = {
  'nav': 'Gedächtnis',
  'intro': 'AIS erinnert sich in jedem neuen Chat an diese Notizen. Es speichert eine, wenn Sie „Merk dir …“ sagen oder eine dauerhafte Vorliebe nennen. Notizen werden auf diesem Computer gespeichert und an das Modell gesendet, mit dem Sie chatten.',
  'enabled': 'Gedächtnis verwenden',
  'enabledHint': 'Beim Ausschalten bleiben Ihre Notizen erhalten, werden aber nicht mehr verwendet.',
  'add': 'Notiz hinzufügen',
  'addPlaceholder': 'Zum Beispiel: Ich bevorzuge kurze Antworten.',
  'empty': 'Noch keine Notizen.',
  'everywhere': 'Alle Projekte',
  'edit': 'Notiz bearbeiten',
  'delete': 'Notiz löschen',
  'save': 'Speichern',
  'cancel': 'Abbrechen',
  'failed.load': 'Die Notizen konnten nicht geladen werden. Schließen Sie die Einstellungen und öffnen Sie diese Seite erneut.',
  'failed.save': 'Die Notiz konnte nicht gespeichert werden. Versuchen Sie es erneut.',
  'failed.full': 'Sie haben 200 Notizen erreicht. Löschen Sie eine, bevor Sie eine weitere hinzufügen.',
  'failed.remove': 'Die Notiz konnte nicht gelöscht werden. Versuchen Sie es erneut.',
}

/** Russian copy. */
export const ru: Copy = {
  'nav': 'Память',
  'intro': 'AIS помнит эти заметки в каждом новом чате. Он сохраняет заметку, когда вы говорите «запомни, что…» или сообщаете о постоянном предпочтении. Заметки хранятся на этом компьютере и отправляются модели, с которой вы общаетесь.',
  'enabled': 'Использовать память',
  'enabledHint': 'При отключении заметки сохранятся, но не будут использоваться.',
  'add': 'Добавить заметку',
  'addPlaceholder': 'Например: Я предпочитаю короткие ответы.',
  'empty': 'Заметок пока нет.',
  'everywhere': 'Все проекты',
  'edit': 'Изменить заметку',
  'delete': 'Удалить заметку',
  'save': 'Сохранить',
  'cancel': 'Отмена',
  'failed.load': 'Не удалось загрузить заметки. Закройте настройки и снова откройте эту страницу.',
  'failed.save': 'Не удалось сохранить заметку. Повторите попытку.',
  'failed.full': 'Достигнут предел в 200 заметок. Удалите одну, прежде чем добавить новую.',
  'failed.remove': 'Не удалось удалить заметку. Повторите попытку.',
}

/** Portuguese copy. */
export const pt: Copy = {
  'nav': 'Memória',
  'intro': 'O AIS lembra-se destas notas em cada novo chat. Guarda uma quando diz “lembra-te de que…” ou partilha uma preferência duradoura. As notas ficam neste computador e são enviadas ao modelo com que conversa.',
  'enabled': 'Usar memória',
  'enabledHint': 'Ao desativar, as notas são mantidas, mas deixam de ser usadas.',
  'add': 'Adicionar nota',
  'addPlaceholder': 'Por exemplo: Prefiro respostas curtas.',
  'empty': 'Ainda não há notas.',
  'everywhere': 'Todos os projetos',
  'edit': 'Editar nota',
  'delete': 'Eliminar nota',
  'save': 'Guardar',
  'cancel': 'Cancelar',
  'failed.load': 'Não foi possível carregar as notas. Feche as Definições e abra esta página novamente.',
  'failed.save': 'Não foi possível guardar a nota. Tente novamente.',
  'failed.full': 'Atingiu 200 notas. Elimine uma antes de adicionar outra.',
  'failed.remove': 'Não foi possível eliminar a nota. Tente novamente.',
}
