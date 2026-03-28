;(function () {
  'use strict'

  var BLAZE_RODS_PER_BONE_BLOCK = 0.75
  var BONES_PER_BONE_BLOCK = 3
  var STORAGE_KEY = 'kelp-theme'
  var THEMES = ['dim', 'light', 'dark', 'nord', 'sunset', 'cupcake']

  var SUFFIX_MULT = { k: 1e3, m: 1e6, b: 1e9 }

  function parseScaledNumber(raw) {
    var s = String(raw).replace(/,/g, '').trim()
    if (s === '') return null
    var mult = 1
    var last = s[s.length - 1].toLowerCase()
    if (last === 'k' || last === 'm' || last === 'b') {
      mult = SUFFIX_MULT[last]
      s = s.slice(0, -1).trim()
    }
    if (s === '') return null
    var n = Number(s)
    if (!Number.isFinite(n)) return null
    return n * mult
  }

  function parseProfitPerHourInput(raw) {
    var t = String(raw).replace(/,/g, '').trim()
    if (t === '') return null
    var last = t[t.length - 1].toLowerCase()
    if (last === 'k' || last === 'm' || last === 'b') {
      return parseScaledNumber(t)
    }
    var n = Number(t)
    if (!Number.isFinite(n)) return null
    return n * 1e6
  }

  function formatWithCommas(value, opts) {
    opts = opts || {}
    return new Intl.NumberFormat('en-US', Object.assign({ maximumFractionDigits: 2 }, opts)).format(value)
  }

  function formatAfkHours(hours) {
    return (
      new Intl.NumberFormat('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 2 }).format(hours) + ' h'
    )
  }

  function calculateKelpFarm(input) {
    var costPerBoneBlock =
      input.boneBlockPrice + BLAZE_RODS_PER_BONE_BLOCK * input.blazeRodPrice
    var boneBlocks = input.investment / costPerBoneBlock
    var blazeRods = boneBlocks * BLAZE_RODS_PER_BONE_BLOCK
    var revenue = boneBlocks * input.driedKelpBlockPrice
    var profit = revenue - input.investment
    var profitPercent = (profit / input.investment) * 100
    var afkHours = revenue / input.profitPerHour
    return {
      costPerBoneBlock: costPerBoneBlock,
      boneBlocks: boneBlocks,
      blazeRods: blazeRods,
      revenue: revenue,
      profit: profit,
      profitPercent: profitPercent,
      afkHours: afkHours,
    }
  }

  function tryBuildInput(state) {
    var investment = parseScaledNumber(state.investmentStr)
    var rawBone = parseScaledNumber(state.boneStr)
    var blazeRodPrice = parseScaledNumber(state.blazeStr)
    var driedKelpBlockPrice = parseScaledNumber(state.driedKelpStr)
    var profitPerHour = parseProfitPerHourInput(state.profitHourStr)

    if (
      investment === null ||
      rawBone === null ||
      blazeRodPrice === null ||
      driedKelpBlockPrice === null ||
      profitPerHour === null
    ) {
      return null
    }

    var boneBlockPrice =
      state.boneMode === 'bone' ? rawBone * BONES_PER_BONE_BLOCK : rawBone

    if (investment <= 0 || rawBone < 0 || blazeRodPrice < 0) return null
    if (driedKelpBlockPrice <= 0 || profitPerHour <= 0) return null

    var costPerBone = boneBlockPrice + BLAZE_RODS_PER_BONE_BLOCK * blazeRodPrice
    if (costPerBone <= 0 || !Number.isFinite(costPerBone)) return null

    return {
      investment: investment,
      boneBlockPrice: boneBlockPrice,
      blazeRodPrice: blazeRodPrice,
      driedKelpBlockPrice: driedKelpBlockPrice,
      profitPerHour: profitPerHour,
    }
  }

  function buildCopyText(r) {
    var pct = formatWithCommas(r.profitPercent)
    return [
      'Bone blocks: ' + formatWithCommas(r.boneBlocks),
      'Blaze rods: ' + formatWithCommas(r.blazeRods),
      'Revenue: $' + formatWithCommas(r.revenue),
      'Profit: $' + formatWithCommas(r.profit) + ' (' + pct + '%)',
      'AFK time: ' + formatAfkHours(r.afkHours),
    ].join('\n')
  }

  function showToast(message, isError) {
    var root = document.getElementById('toast-root')
    if (!root) return
    var el = document.createElement('div')
    el.className = 'toast' + (isError ? ' toast--err' : '')
    el.textContent = message
    root.appendChild(el)
    setTimeout(function () {
      el.remove()
    }, isError ? 3200 : 2400)
  }

  var negToastKey = null

  function checkNegative(state) {
    var flags = []
    var inv = parseScaledNumber(state.investmentStr)
    var bone = parseScaledNumber(state.boneStr)
    var blaze = parseScaledNumber(state.blazeStr)
    var kelp = parseScaledNumber(state.driedKelpStr)
    var pH = parseProfitPerHourInput(state.profitHourStr)

    if (inv !== null && inv < 0) flags.push('investment')
    if (bone !== null && bone < 0) flags.push('bone')
    if (blaze !== null && blaze < 0) flags.push('blaze')
    if (kelp !== null && kelp < 0) flags.push('kelp')
    if (pH !== null && pH < 0) flags.push('profitHour')

    var key = flags.length ? flags.sort().join('|') : null
    if (key && key !== negToastKey) {
      negToastKey = key
      showToast('Values cannot be negative.', true)
    }
    if (!key) negToastKey = null
  }

  function readState() {
    return {
      investmentStr: document.getElementById('investment').value,
      boneStr: document.getElementById('bone').value,
      blazeStr: document.getElementById('blaze').value,
      driedKelpStr: document.getElementById('dried-kelp').value,
      profitHourStr: document.getElementById('profit-hour').value,
      boneMode: document.getElementById('bone-toggle').getAttribute('aria-pressed') === 'true' ? 'bone' : 'boneblock',
    }
  }

  function setBoneUi(mode) {
    var isBone = mode === 'bone'
    var btn = document.getElementById('bone-toggle')
    var img = document.getElementById('bone-sprite-img')
    var label = document.getElementById('bone-sprite-label')
    var hint = document.getElementById('bone-sprite-hint')
    var boneFieldLabel = document.getElementById('bone-label')

    btn.setAttribute('aria-pressed', isBone ? 'true' : 'false')
    img.src = isBone ? 'mc/bone.png' : 'mc/bone_block.png'
    img.alt = isBone
      ? 'Bone — click for bone block pricing'
      : 'Bone block — click for bone pricing'
    label.textContent = isBone ? 'Bone' : 'Bone block'
    hint.textContent = isBone ? '3 bones = 1 block · click → block' : 'click → bone'
    boneFieldLabel.textContent = isBone ? 'Bone price (×3 = block cost)' : 'Bone block price'
  }

  function recalc() {
    var state = readState()
    checkNegative(state)
    var parsed = tryBuildInput(state)
    var placeholder = document.getElementById('results-placeholder')
    var card = document.getElementById('results-card')
    var profitEl = document.getElementById('out-profit')

    if (!parsed) {
      placeholder.classList.remove('hidden')
      card.classList.add('hidden')
      return
    }

    var r = calculateKelpFarm(parsed)
    placeholder.classList.add('hidden')
    card.classList.remove('hidden')

    document.getElementById('out-bone-blocks').textContent = formatWithCommas(r.boneBlocks)
    document.getElementById('out-blaze-rods').textContent = formatWithCommas(r.blazeRods)
    document.getElementById('out-revenue').textContent = '$' + formatWithCommas(r.revenue)

    profitEl.textContent =
      '$' + formatWithCommas(r.profit) + ' (' + formatWithCommas(r.profitPercent) + '%)'
    profitEl.classList.remove('v--profit-pos', 'v--profit-neg')
    if (r.profit >= 0) profitEl.classList.add('v--profit-pos')
    else profitEl.classList.add('v--profit-neg')

    document.getElementById('out-afk').textContent = formatAfkHours(r.afkHours)
  }

  function initThemeSelect() {
    var sel = document.getElementById('theme-select')
    try {
      var saved = localStorage.getItem(STORAGE_KEY)
      if (saved && THEMES.indexOf(saved) !== -1) {
        sel.value = saved
      }
    } catch (e) {
      /* ignore */
    }

    sel.addEventListener('change', function () {
      var v = sel.value
      document.documentElement.setAttribute('data-theme', v)
      try {
        localStorage.setItem(STORAGE_KEY, v)
      } catch (e) {
        /* ignore */
      }
    })
  }

  function init() {
    document.getElementById('investment').value = ''
    document.getElementById('bone').value = '500'
    document.getElementById('blaze').value = '151'
    document.getElementById('dried-kelp').value = '750'
    document.getElementById('profit-hour').value = '15'

    var ids = ['investment', 'bone', 'blaze', 'dried-kelp', 'profit-hour']
    ids.forEach(function (id) {
      document.getElementById(id).addEventListener('input', recalc)
    })

    document.getElementById('bone-toggle').addEventListener('click', function () {
      var btn = document.getElementById('bone-toggle')
      var next = btn.getAttribute('aria-pressed') === 'true' ? 'boneblock' : 'bone'
      setBoneUi(next)
      recalc()
    })

    document.getElementById('btn-copy').addEventListener('click', function () {
      var state = readState()
      var parsed = tryBuildInput(state)
      if (!parsed) {
        showToast('Nothing to copy yet.', true)
        return
      }
      var r = calculateKelpFarm(parsed)
      var text = buildCopyText(r)
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(
          function () {
            showToast('Copied to clipboard', false)
          },
          function () {
            showToast('Could not copy.', true)
          },
        )
      } else {
        showToast('Could not copy.', true)
      }
    })

    initThemeSelect()
    setBoneUi('boneblock')
    recalc()
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init)
  } else {
    init()
  }
})()
