#!/usr/bin/env python3
"""Блок «Telegram-канал»: 6 последних постов канала, вшитых в страницу статично (без сторонних скриптов).

Читает публичную страницу https://t.me/s/cgrowthglobal, берёт последние посты с текстом
(дата, заголовок = первая строка, ссылка на пост, картинка) и вшивает их в HTML
между метками <!-- tg-feed:start --> и <!-- tg-feed:end --> — карточками тёмной ленты (вариант B, 10.12).
Служебные посты («закрепил…») пропускает.

На живом сайте запускается сам 2 раза в день: .github/workflows/tg-feed.yml в репозитории сайта (там копия этого скрипта).
Руками — перед выкладкой (из папки site-v4):
  python3 tools/build_tg_feed.py --download          # скачать картинки новых постов -> assets/tg/<пост>.webp
  python3 tools/build_tg_feed.py --local <папка>     # взять уже скачанные <пост>-1.jpg, без загрузок картинок
  python3 tools/build_tg_feed.py                     # картинки — только те, что уже лежат в assets/tg/
Опции: --target <файл> (по умолчанию index.html), --count 5, --skip 1524,1520 (не показывать посты),
       --html <файл> (взять сохранённую страницу канала вместо сети — для сухого прогона).

Анонсы встреч, которые уже стоят в блоке «Встречи декабря» (id="events" в той же странице), в ленту не идут (F25):
  - номера из EVENT_POSTS ниже (1519 — Vibe Code & Network, 1521 — C-Growth Insights);
  - и сами по ключам блока встреч: пост со ссылкой Luma из этого блока; пост, в первой строке которого есть название встречи (часть заголовка <h3>
    до двоеточия, без года), или пост-календарь, где названы 2+ даты встреч блока (напр. 1514 «Декабрь в C-Growth»).
  Повтор уже взятого поста (то же начало текста) тоже пропускается, из двух остаётся тот, что с картинкой. Вместо них лента добирается следующими постами (скрипт листает канал назад, до 5 страниц).
  Что отброшено и почему — печатается при запуске. Сменился блок встреч → EVENT_POSTS поправить, ключи подтянутся сами.

Картинка поста ищется по порядку: --local <пост>-1.jpg → --download из поста → уже лежащая assets/tg/<пост>.webp →
запасная из FALLBACK ниже (пост без своей картинки, напр. 1519 → обложка встречи 02.12) → пустая рамка.
Нужен Pillow (pip install pillow) — для перевода картинок в webp.
"""
import argparse, html, io, os, re, sys, urllib.request
from datetime import datetime

SITE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CHANNEL = 'cgrowthglobal'
UA = 'Mozilla/5.0 (site-feed-builder)'
# Посты без своей картинки: номер поста -> картинка из assets (путь от папки site-v4)
FALLBACK = {1519: 'assets/events/2026-12-02.webp'}
# Посты-анонсы встреч из блока «Встречи декабря» — в ленту не берём, там они уже есть
EVENT_POSTS = {1519, 1521, 1533, 1536}


def fetch(url):
    req = urllib.request.Request(url, headers={'User-Agent': UA})
    with urllib.request.urlopen(req, timeout=20) as r:
        return r.read()


def text_of(fragment):
    s = re.sub(r'<br\s*/?>', '\n', fragment)
    s = re.sub(r'<[^>]+>', '', s)
    s = html.unescape(s)
    s = re.sub(r'[ \t ]+', ' ', s)
    return re.sub(r'\n{2,}', '\n', s).strip()


LUMA = r'href="https://(?:luma\.com|lu\.ma)/([\w-]+)'  # ссылка на регистрацию: по ней узнаём анонс, пока номер поста неизвестен


def parse(page):
    posts = []
    for chunk in page.split('<div class="tgme_widget_message_wrap')[1:]:
        m = re.search(r'data-post="%s/(\d+)"' % CHANNEL, chunk)
        if not m:
            continue
        head = chunk[:chunk.find('data-post=') + 200]
        if 'service_message' in head or re.search(r'channel pinned|закрепил', chunk):
            continue
        t = re.search(r'<time datetime="([^"]+)"', chunk)
        body = re.search(r'<div class="tgme_widget_message_text[^"]*"[^>]*>(.*?)</div>', chunk, re.S)
        img = re.search(r"tgme_widget_message_photo_wrap[^>]*background-image:url\('([^']+)'\)", chunk)
        if not img:  # пост с видео: кадр-обложка ролика (28.12: пост 1538 встал бы пустой рамкой)
            img = re.search(r"tgme_widget_message_video_thumb[^>]*background-image:url\('([^']+)'\)", chunk)
        text = text_of(body.group(1)) if body else ''
        if not text:
            continue
        posts.append(dict(num=int(m.group(1)), date=t.group(1)[:10] if t else '', text=text,
                          img=img.group(1) if img else None, luma=set(re.findall(LUMA, chunk))))
    posts.sort(key=lambda p: p['num'])
    return posts


def norm(s):
    s = html.unescape(s).lower().replace('ё', 'е')
    s = re.sub(r'\b(19|20)\d\d\b', ' ', s)          # год в названии встречи («insights 2026») в посте может не стоять
    return re.sub(r'[^\w&+]+', ' ', s).strip()


def event_keys(src):
    """Из блока id="events" страницы: [названия], [даты дд.мм], {коды ссылок Luma}."""
    m = re.search(r'<section[^>]*id="events".*?</section>', src, re.S)
    if not m:
        return [], [], set()
    block = m.group(0)
    # <h3> карточки: «Название: подзаголовок» (было до 11.12) или «дд.мм, тип: Название: подзаголовок» (карточка = обложка + кнопка, h3 для читалок)
    heads = [re.sub(r'^\d\d\.\d\d,[^:]*:\s*', '', re.sub(r'<[^>]+>', '', h).strip()) for h in re.findall(r'<h3[^>]*>(.*?)</h3>', block, re.S)]
    names = [norm(h.split(':')[0]) for h in heads]
    dates = sorted(set(re.findall(r'<time datetime="\d{4}-(\d\d)-(\d\d)"', block)))  # дата в карточке стоит 2 раза: в h3 и под обложкой
    return [n for n in names if len(n) >= 8], ['%s.%s' % (d, mo) for mo, d in dates], set(re.findall(LUMA, block))


def title_of(text):
    text = re.sub(r'#\w+', '', text)
    lines = [re.sub(r'^[^\w«"(]+', '', l, flags=re.U).strip() for l in text.split('\n')]
    title = next(l for l in lines if l)
    if len(title) > 90:  # заголовок слился с текстом поста — режем по первой скобке или концу фразы
        cut = [i for i in (title.find(' ('), title.find('. '), title.find('? ') + 1, title.find('! ') + 1) if i >= 20]
        if cut:
            title = title[:min(cut)].strip()
    return title if len(title) <= 120 else title[:120].rsplit(' ', 1)[0] + '…'


def save_webp(raw, num):
    from PIL import Image
    os.makedirs(os.path.join(SITE, 'assets', 'tg'), exist_ok=True)
    im = Image.open(io.BytesIO(raw)).convert('RGB')
    im.thumbnail((800, 800))
    if im.width > im.height * 1.1:  # широкая картинка: карточка 4:5 срезала бы края, ставим целиком на фон цвета её угла
        bg = Image.new('RGB', (im.width, im.width * 5 // 4), im.getpixel((2, 2)))
        bg.paste(im, (0, (bg.height - im.height) // 2))
        im = bg
    rel = 'assets/tg/%d.webp' % num
    im.save(os.path.join(SITE, rel), 'WEBP', quality=80, method=6)
    return rel, im.size


def image_size(rel):
    from PIL import Image
    with Image.open(os.path.join(SITE, rel)) as im:
        return im.size


def card(p, img):
    """Карточка тёмной ленты (вариант B): обложка 4:5, дата, заголовок в 2 строки; вся карточка — ссылка на пост."""
    d = datetime.strptime(p['date'], '%Y-%m-%d').strftime('%d.%m.%Y') if p['date'] else ''
    url = 'https://t.me/%s/%d' % (CHANNEL, p['num'])
    pic = ('<img src="%s" width="%d" height="%d" alt="" loading="lazy" draggable="false">' % (img[0], img[1][0], img[1][1])) if img \
        else '<span class="tg-noimg" aria-hidden="true"></span>'
    return ('            <li class="badge"><a href="%s" target="_blank" rel="noopener" draggable="false">'
            '%s<time datetime="%s">%s</time><b>%s</b></a></li>') % (url, pic, p['date'], d, html.escape(title_of(p['text'])))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--download', action='store_true', help='скачать картинки постов')
    ap.add_argument('--local', help='папка с уже скачанными <пост>-1.jpg')
    ap.add_argument('--target', default=os.path.join(SITE, 'index.html'))
    ap.add_argument('--count', type=int, default=5)
    ap.add_argument('--html', help='сохранённая страница t.me/s/cgrowthglobal вместо сети')
    ap.add_argument('--skip', default='', help='номера постов через запятую, которые не показывать')
    a = ap.parse_args()

    skip = {int(x) for x in a.skip.split(',') if x.strip()}
    src = open(a.target, encoding='utf-8').read()
    if '<!-- tg-feed:start -->' not in src:
        sys.exit('В %s нет меток <!-- tg-feed:start --> / <!-- tg-feed:end -->' % a.target)
    names, dates, luma = event_keys(src)

    def reason(p):
        if p['num'] in skip:
            return '--skip'
        if p['num'] in EVENT_POSTS:
            return 'EVENT_POSTS'
        if p['luma'] & luma:
            return 'ссылка Luma встречи из блока'
        first = norm(next(l for l in p['text'].split('\n') if l.strip()))  # только первая строка: в конце постов встречи часто упомянуты рекламой
        hit = next((n for n in names if n in first), None)
        if hit:
            return 'встреча «%s»' % hit
        if sum(1 for d in dates if re.search(r'(?<![\d.])%s(?!\d)' % re.escape(d), p['text'])) >= 2:
            return 'календарь встреч'
        return None

    found, seen, before = [], set(), None
    for _ in range(1 if a.html else 5):
        page = open(a.html, encoding='utf-8').read() if a.html else \
            fetch('https://t.me/s/%s%s' % (CHANNEL, '?before=%d' % before if before else '')).decode('utf-8')
        batch = [p for p in parse(page) if p['num'] not in seen]
        if not batch:
            break
        for p in sorted(batch, key=lambda p: -p['num']):
            seen.add(p['num'])
            r = reason(p)
            dup = next((i for i, q in enumerate(found) if norm(q['text'])[:60] == norm(p['text'])[:60]), None)
            if not r and dup is not None:  # тот же пост дважды (ответ-репост): оставляем версию с картинкой
                if p['img'] and not found[dup]['img']:
                    print('  замена', found[dup]['num'], '→', p['num'], '— тот же пост, у этого есть картинка')
                    found[dup] = p
                    continue
                r = 'повтор поста %d' % found[dup]['num']
            if r:
                print('  пропуск', p['num'], '—', r)
            elif len(found) < a.count:
                found.append(p)
        before = min(p['num'] for p in batch)
        if len(found) >= a.count:
            break
    posts = sorted(found, key=lambda p: -p['num'])  # новые первыми
    if len(posts) < a.count:
        sys.exit('Нашлось только %d постов с текстом — проверь страницу канала' % len(posts))
    prefix = os.path.relpath(SITE, os.path.dirname(os.path.abspath(a.target)))
    prefix = '' if prefix == '.' else prefix + '/'

    cards = []
    for p in posts:
        img = None
        local = os.path.join(a.local, '%d-1.jpg' % p['num']) if a.local else None
        if local and os.path.exists(local):
            rel, size = save_webp(open(local, 'rb').read(), p['num'])
            img = (prefix + rel, size)
        elif a.download and p['img']:
            rel, size = save_webp(fetch(p['img']), p['num'])
            img = (prefix + rel, size)
        else:
            have = 'assets/tg/%d.webp' % p['num']
            rel = have if os.path.exists(os.path.join(SITE, have)) else FALLBACK.get(p['num'])
            if rel and os.path.exists(os.path.join(SITE, rel)):
                img = (prefix + rel, image_size(rel))
        src_note = 'без картинки' if not img else ('запасная ' + img[0] if p['num'] in FALLBACK and img[0].endswith(FALLBACK[p['num']]) else 'картинка')
        cards.append(card(p, img))
        print(' ', p['num'], p['date'], src_note, '|', title_of(p['text'])[:60])

    block = '<!-- tg-feed:start -->\n%s\n            <!-- tg-feed:end -->' % '\n'.join(cards)
    out = re.sub(r'<!-- tg-feed:start -->.*?<!-- tg-feed:end -->', lambda m: block, src, flags=re.S)
    open(a.target, 'w', encoding='utf-8').write(out)
    print('ok:', a.target)


if __name__ == '__main__':
    main()
