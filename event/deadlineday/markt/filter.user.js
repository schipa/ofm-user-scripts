// ==UserScript==
// @name         OnlineFussballManager: [Event] Deadline Day – Markt Filter
// @namespace    https://github.com/schipa
// @version      1.0.2
// @description  Fügt im Markt eine Filterfunktion hinzu, um uninteressante Spieler abzudunkeln.
// @author       schipa
// @match        https://www.onlinefussballmanager.de/event/deadlineday/index.php
// @icon         https://www.onlinefussballmanager.de/favicon.ico
// @homepageURL  https://github.com/schipa/ofm-user-scripts
// @downloadURL  https://raw.githubusercontent.com/schipa/ofm-user-scripts/refs/heads/main/event/deadlineday/markt/filter.user.js
// @updateURL    https://raw.githubusercontent.com/schipa/ofm-user-scripts/refs/heads/main/event/deadlineday/markt/filter.user.js
// @grant        none
// ==/UserScript==

;(function () {
    'use strict'

    if (!CSS || !CSS.supports) {
        console.error('OfmUserScript [event/deadlineday/markt/filter]: `CSS.supports` is not available')
        return
    }

    if (!CSS.supports('selector(:has(*))')) {
        console.error('OfmUserScript [event/deadlineday/markt/filter]: has() is not supported')
        return
    }

    if (!CSS.supports('selector(:not(*,*))')) {
        console.error('OfmUserScript [event/deadlineday/markt/filter]: not() with multiple selectors is not supported')
        return
    }

    class UI {
        localStorageKey = 'ofm-user-script.event-deadlineday-markt-filter'
        styleId = 'ofm-user-script.event-deadlineday-markt-filter-style'
        opacity = 0.1
        active = true

        /** @type {HTMLStyleElement | null} */
        styleEl = null

        /** @type {Filter[]} */
        filters = []

        constructor() {
            const ui = this

            const orders = document.querySelector('[data-side="orders"]')
            const aside = orders.parentElement
            const box = orders.cloneNode(true)

            const head = box.querySelector('.ev-side-box__head')
            head.querySelector('& > .ev-side-box__title > svg').outerHTML = SVG.filter()
            head.querySelector('& > .ev-side-box__title > span').innerText = 'Filter'

            const body = box.querySelector('& > .ev-side-box__body')
            body.innerHTML = ''

            // COLLAPSE BUTTON
            const toggleBtn = head.querySelector('& > .ev-side-box__toggle')
            function toggleCollapsed(collapsed) {
                box.dataset.collapsed = collapsed ? 'true' : 'false'
                toggleBtn.setAttribute('aria-expanded', collapsed ? 'false' : 'true')
                toggleBtn.setAttribute('aria-label', collapsed ? 'Ausklappen' : 'Einklappen')
                toggleBtn.dataset.tooltip = collapsed ? 'Ausklappen' : 'Einklappen'
                localStorage.setItem(ui.getLocalStorageKey('collapsed'), collapsed ? 'true' : 'false')
            }
            toggleCollapsed(localStorage.getItem(this.getLocalStorageKey('collapsed')) === 'true')
            head.addEventListener('click', () => {
                const collapsed = box.dataset.collapsed !== 'true'
                toggleCollapsed(collapsed)
            })

            // ACTIVATE BUTTON
            const activeBtn = head.querySelector('& > .ev-side-box__undock')
            function toggleActive(active) {
                ui.active = active
                activeBtn.innerHTML = active ? SVG.checked() : SVG.unchecked()
                activeBtn.setAttribute('aria-label', active ? 'Deaktivieren' : 'Aktivieren')
                activeBtn.dataset.tooltip = active ? 'Deaktivieren' : 'Aktivieren'
                localStorage.setItem(ui.getLocalStorageKey('active'), active ? 'true' : 'false')
                ui.applyFilters()
            }
            toggleActive((localStorage.getItem(this.getLocalStorageKey('active')) ?? 'true') === 'true')
            activeBtn.addEventListener('click', (event) => {
                event.stopPropagation()
                const active = !ui.active
                toggleActive(active)
            })

            // NEW FILTER
            const newFilter = document.createElement('div')
            newFilter.id = 'user-script-form'
            newFilter.style.display = 'flex'
            newFilter.style.flexDirection = 'column'
            newFilter.style.gap = '20px'

            newFilter.appendChild(this.newSelectFilter('tier'))
            newFilter.appendChild(this.newSelectFilter('position'))
            newFilter.appendChild(this.newAddFilterButton())
            body.appendChild(newFilter)

            // TABLE LIST
            const tableWrapper = document.createElement('div')
            tableWrapper.style.marginTop = '10px'
            tableWrapper.style.paddingTop = '10px'
            tableWrapper.style.borderTop = '1px solid var(--ev-color-line-muted)'

            const table = document.createElement('table')
            table.id = 'user-script-table'
            table.style.width = '100%'
            table.innerHTML = '<thead><tr><th>Kartenstufe</th><th>Position</th><th></th></tr></head><tbody></tbody>'

            tableWrapper.appendChild(table)
            body.appendChild(tableWrapper)

            // INSERT UI INTO DOM
            aside.append(box)
        }

        applyFilters() {
            if (!this.styleEl) {
                const styleEl = document.createElement('style')
                styleEl.id = this.styleId
                this.styleEl = styleEl
                document.head.appendChild(styleEl)
            }

            this.styleEl.textContent = '.ev-offer { opacity: 1; transition: opacity 100ms linear; }'

            if (!this.active || this.filters.length == 0) {
                return
            }

            const filterSelectors = this.filters.map((filter) => `:has(${filter.getSelector()})`).join(',')
            this.styleEl.textContent += `.ev-offer:not(:hover,${filterSelectors}) { opacity: ${this.opacity}; }`
        }

        loadFilters() {
            try {
                const json = localStorage.getItem(this.getLocalStorageKey()) ?? '[]'
                const array = JSON.parse(json)
                this.filters = array.map((entry) => Filter.fromObject(entry))
            } catch (e) {
                this.filters = []
            }
            this.updateTable()
        }

        saveFilters() {
            if (this.filters.length == 0) {
                localStorage.removeItem(this.getLocalStorageKey())
            } else {
                localStorage.setItem(this.getLocalStorageKey(), JSON.stringify(this.filters))
            }
        }

        getLocalStorageKey(key) {
            return this.localStorageKey + (key ? '.' + key : '')
        }

        newAddFilterButton() {
            const wrapper = document.createElement('div')
            wrapper.classList.add('ev-modal__buttons')

            const button = document.createElement('button')
            button.type = 'button'
            button.classList.add('ev-modal__button', 'ev-modal__button--secondary')
            button.innerText = 'Filter hinzufügen'

            wrapper.appendChild(button)

            button.addEventListener('click', () => {
                const form = document.getElementById('user-script-form')
                const filter = new Filter()
                let hasValue = false
                form.querySelectorAll('select').forEach((select) => {
                    const property = select.dataset.property
                    const value = select.value
                    select.value = null
                    if (value) {
                        filter[property] = value
                        hasValue = true
                    }
                })

                if (hasValue) {
                    this.filters.push(filter)
                    this.applyFilters()
                    this.saveFilters()
                    this.updateTable()
                }
            })

            return wrapper
        }

        newDelFilterButton(index) {
            const button = document.createElement('button')
            button.type = 'button'
            button.classList.add('ev-side-box__undock')
            button.style.position = 'static'
            button.dataset.index = index
            button.dataset.tooltip = 'Filter löschen'
            button.innerHTML = SVG.trash()
            return button
        }

        newSelectFilter(name) {
            let title = ''
            let options = {}
            switch (name) {
                case 'tier':
                    title = 'Kartenstufe'
                    options = this.getTierOptions()
                    break
                case 'position':
                    title = 'Position'
                    options = this.getPositionOptions()
                    break
            }

            const wrapper = document.createElement('div')

            const group = document.createElement('div')
            group.classList.add('ev-trade-filter__group')

            const heading = document.createElement('h3')
            heading.classList.add('ev-trade-filter__title')
            heading.innerText = title

            const choose = document.createElement('span')
            choose.classList.add('ev-trade-filter__choose')

            const select = document.createElement('select')
            select.classList.add('ev-trade-filter__club')
            select.setAttribute('aria-label', title)
            select.dataset.property = name

            const empty = document.createElement('option')
            select.appendChild(empty)

            Object.entries(options).forEach(([value, title]) => {
                const option = empty.cloneNode()
                option.value = value
                option.innerText = title
                select.appendChild(option)
            })

            choose.appendChild(select)
            group.appendChild(heading)
            group.appendChild(choose)
            wrapper.appendChild(group)

            return wrapper
        }

        updateTable() {
            const table = document.getElementById('user-script-table')

            table.parentElement.style.display = this.filters.length ? '' : 'none'

            let html = ''
            this.filters.forEach((filter, index) => {
                const tierLabel = this.getTierOptions()[filter.tier] ?? ''
                const positionLabel = this.getPositionOptions()[filter.position] ?? ''
                html += '<tr>'
                html += `<td>${tierLabel}</td>`
                html += `<td>${positionLabel}</td>`
                html += `<td style="text-align: right;">${this.newDelFilterButton(index).outerHTML}</td>`
                html += '</tr>'
            })

            table.querySelector('tbody').innerHTML = html

            table.querySelectorAll('button').forEach((button) => {
                button.addEventListener('click', () => {
                    const index = button.dataset.index

                    this.filters.splice(index, 1)
                    this.applyFilters()
                    this.saveFilters()
                    this.updateTable()
                })
            })
        }

        getTierOptions() {
            return {
                bronze: 'Bronze',
                silber: 'Silber',
                gold: 'Gold',
                kapitaen: 'Kapitän',
                holo: 'Holo',
                diamant: 'Diamant',
                nostalgic: 'Nostalgic',
                signature: 'Signature',
                legende: 'Legende',
            }
        }

        getPositionOptions() {
            return {
                TOR: 'Tor',
                ABW: 'Abwehr',
                MIT: 'Mittelfeld',
                ANG: 'Sturm',
            }
        }
    }

    class Filter {
        tier
        position

        constructor(tier, position) {
            this.tier = tier
            this.position = position
        }

        getSelector() {
            const parts = Object.entries(this)
            return parts
                .filter(([key, value]) => value != null)
                .map(([key, value]) => `[data-${key}="${value}"]`)
                .join('')
        }

        static fromObject(data) {
            const filter = new Filter()
            filter.tier = data.tier
            filter.position = data.position
            return filter
        }
    }

    class SVG {
        static checked() {
            return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" class="ev-icon"><g fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2"><path d="M21 10.656V19a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h12.344"/><path d="m9 11l3 3L22 4"/></g></svg>'
        }

        static filter() {
            return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" class="ev-icon"><path fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M10 20a1 1 0 0 0 .553.895l2 1A1 1 0 0 0 14 21v-7a2 2 0 0 1 .517-1.341L21.74 4.67A1 1 0 0 0 21 3H3a1 1 0 0 0-.742 1.67l7.225 7.989A2 2 0 0 1 10 14z"/></svg>'
        }

        static trash() {
            return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" class="ev-icon"><path fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M10 11v6m4-6v6m5-11v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>'
        }

        static unchecked() {
            return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" class="ev-icon"><rect width="18" height="18" x="3" y="3" rx="2"/></svg>'
        }
    }

    let interval = setInterval(() => {
        const orders = document.querySelector('[data-side="orders"]')
        if (orders) {
            const ui = new UI()
            ui.loadFilters()
            ui.applyFilters()
            clearInterval(interval)
            interval = undefined
        }
    }, 50)
})()
