/** Cost control copy. */

/** English copy. */
export const en = {
  title: 'Spending',
  hint: 'Estimated from each model’s token prices, in US dollars. Your provider’s bill is what counts. A chat stops before its next request once a limit is reached. Models without a known price, such as local ones, are not counted.',
  thisMonth: 'This month',
  chatLimit: 'Limit per chat',
  monthLimit: 'Limit per month',
  noLimit: 'No limit',
  invalid: 'Enter an amount such as 5 or 2.50.',
  saveFailed: 'Could not save. Try again.',
  loadFailed: 'Could not load this month’s cost.',
  chatCost: 'Estimated cost of this chat: {amount}',
  chatCostHint: 'Estimated cost of this chat',
  chatCostPartial: 'Estimated cost of this chat. Some requests used a model without a known price and are not included.',
}

/** Chinese copy. */
export const zh: Record<keyof typeof en, string> = {
  title: '支出',
  hint: '根据每个模型的 token 价格估算，以美元计，实际以提供方账单为准。达到上限后，对话会在下一次请求前停止。没有已知价格的模型（例如本地模型）不计入。',
  thisMonth: '本月',
  chatLimit: '每个对话的上限',
  monthLimit: '每月上限',
  noLimit: '无上限',
  invalid: '请输入金额，例如 5 或 2.50。',
  saveFailed: '无法保存，请重试。',
  loadFailed: '无法加载本月费用。',
  chatCost: '此对话的估算费用：{amount}',
  chatCostHint: '此对话的估算费用',
  chatCostPartial: '此对话的估算费用。部分请求使用了没有已知价格的模型，未计入。',
}

/** Japanese copy. */
export const ja: Record<keyof typeof en, string> = {
  title: '支出',
  hint: '各モデルのトークン価格から米ドルで見積もった金額です。実際の金額はプロバイダーの請求をご確認ください。上限に達すると、次のリクエストの前にチャットが停止します。ローカルモデルなど、価格が不明なモデルは含まれません。',
  thisMonth: '今月',
  chatLimit: 'チャットごとの上限',
  monthLimit: '1 か月の上限',
  noLimit: '上限なし',
  invalid: '5 や 2.50 のように金額を入力してください。',
  saveFailed: '保存できませんでした。もう一度お試しください。',
  loadFailed: '今月の費用を読み込めませんでした。',
  chatCost: 'このチャットの推定費用: {amount}',
  chatCostHint: 'このチャットの推定費用',
  chatCostPartial: 'このチャットの推定費用です。価格が不明なモデルへのリクエストは含まれていません。',
}

/** Spanish copy. */
export const es: Record<keyof typeof en, string> = {
  title: 'Gasto',
  hint: 'Estimado con los precios por token de cada modelo, en dólares estadounidenses. Lo que cuenta es la factura de su proveedor. Al alcanzar un límite, el chat se detiene antes de la siguiente solicitud. Los modelos sin precio conocido, como los locales, no se cuentan.',
  thisMonth: 'Este mes',
  chatLimit: 'Límite por chat',
  monthLimit: 'Límite por mes',
  noLimit: 'Sin límite',
  invalid: 'Introduzca un importe, como 5 o 2.50.',
  saveFailed: 'No se pudo guardar. Inténtelo de nuevo.',
  loadFailed: 'No se pudo cargar el coste de este mes.',
  chatCost: 'Coste estimado de este chat: {amount}',
  chatCostHint: 'Coste estimado de este chat',
  chatCostPartial: 'Coste estimado de este chat. Algunas solicitudes usaron un modelo sin precio conocido y no están incluidas.',
}

/** French copy. */
export const fr: Record<keyof typeof en, string> = {
  title: 'Dépenses',
  hint: 'Estimation d’après les prix par token de chaque modèle, en dollars américains. Seule la facture de votre fournisseur fait foi. Lorsqu’une limite est atteinte, la discussion s’arrête avant la requête suivante. Les modèles sans prix connu, comme les modèles locaux, ne sont pas comptés.',
  thisMonth: 'Ce mois-ci',
  chatLimit: 'Limite par discussion',
  monthLimit: 'Limite par mois',
  noLimit: 'Aucune limite',
  invalid: 'Saisissez un montant, par exemple 5 ou 2.50.',
  saveFailed: 'Enregistrement impossible. Réessayez.',
  loadFailed: 'Impossible de charger le coût de ce mois.',
  chatCost: 'Coût estimé de cette discussion : {amount}',
  chatCostHint: 'Coût estimé de cette discussion',
  chatCostPartial: 'Coût estimé de cette discussion. Certaines requêtes ont utilisé un modèle sans prix connu et ne sont pas incluses.',
}

/** German copy. */
export const de: Record<keyof typeof en, string> = {
  title: 'Ausgaben',
  hint: 'Geschätzt anhand der Token-Preise jedes Modells, in US-Dollar. Maßgeblich ist die Rechnung Ihres Anbieters. Ist ein Limit erreicht, hält der Chat vor der nächsten Anfrage an. Modelle ohne bekannten Preis, etwa lokale, werden nicht gezählt.',
  thisMonth: 'Dieser Monat',
  chatLimit: 'Limit pro Chat',
  monthLimit: 'Limit pro Monat',
  noLimit: 'Kein Limit',
  invalid: 'Geben Sie einen Betrag ein, z. B. 5 oder 2.50.',
  saveFailed: 'Speichern fehlgeschlagen. Versuchen Sie es erneut.',
  loadFailed: 'Die Kosten dieses Monats konnten nicht geladen werden.',
  chatCost: 'Geschätzte Kosten dieses Chats: {amount}',
  chatCostHint: 'Geschätzte Kosten dieses Chats',
  chatCostPartial: 'Geschätzte Kosten dieses Chats. Einige Anfragen nutzten ein Modell ohne bekannten Preis und sind nicht enthalten.',
}

/** Russian copy. */
export const ru: Record<keyof typeof en, string> = {
  title: 'Расходы',
  hint: 'Оценка по ценам токенов каждой модели, в долларах США. Точная сумма указана в счёте провайдера. При достижении лимита чат останавливается перед следующим запросом. Модели без известной цены, например локальные, не учитываются.',
  thisMonth: 'В этом месяце',
  chatLimit: 'Лимит на чат',
  monthLimit: 'Лимит на месяц',
  noLimit: 'Без лимита',
  invalid: 'Введите сумму, например 5 или 2.50.',
  saveFailed: 'Не удалось сохранить. Повторите попытку.',
  loadFailed: 'Не удалось загрузить расходы за этот месяц.',
  chatCost: 'Оценка стоимости этого чата: {amount}',
  chatCostHint: 'Оценка стоимости этого чата',
  chatCostPartial: 'Оценка стоимости этого чата. Некоторые запросы использовали модель без известной цены и не учтены.',
}

/** Portuguese copy. */
export const pt: Record<keyof typeof en, string> = {
  title: 'Gastos',
  hint: 'Estimativa com base nos preços por token de cada modelo, em dólares americanos. O que vale é a fatura do seu provedor. Ao atingir um limite, o chat para antes da próxima solicitação. Modelos sem preço conhecido, como os locais, não são contados.',
  thisMonth: 'Este mês',
  chatLimit: 'Limite por chat',
  monthLimit: 'Limite por mês',
  noLimit: 'Sem limite',
  invalid: 'Digite um valor, como 5 ou 2.50.',
  saveFailed: 'Não foi possível salvar. Tente novamente.',
  loadFailed: 'Não foi possível carregar o custo deste mês.',
  chatCost: 'Custo estimado deste chat: {amount}',
  chatCostHint: 'Custo estimado deste chat',
  chatCostPartial: 'Custo estimado deste chat. Algumas solicitações usaram um modelo sem preço conhecido e não estão incluídas.',
}
