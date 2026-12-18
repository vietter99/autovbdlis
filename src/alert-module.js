import { fallbackCopyTextToClipboard } from './utils.js';

    const AlertModule = (function () {
        const state = {
            allDossiers: []
        };

        function writeLog(msg) {
            const logContent = document.getElementById('vbdlis-m-logs');
            if (!logContent) return;
            const time = new Date().toLocaleTimeString();
            logContent.innerHTML += `[${time}] ${msg}\n`;
            logContent.scrollTop = logContent.scrollHeight;
        }

        const dsIso = () => state.allDossiers.filter(d => d.isKetIso);

        function copyAllVisible() {
            const lines = dsIso().map(dos => `${dos.loaiHoSo}\t${dos.maHoSoRutGon}\t${dos.nguoiNop}\t${dos.diaChi}`);

            if (lines.length === 0) {
                writeLog("ℹ️ Không có hồ sơ nào đang hiển thị để copy.");
                return;
            }

            const textToCopy = lines.join('\n');
            fallbackCopyTextToClipboard(textToCopy).then(() => {
                const btn = document.getElementById('btn-m-copy-all');
                const oldHtml = btn.innerHTML;
                btn.innerHTML = `<i class="fa fa-check"></i> ${lines.length}`;
                btn.style.background = '#059669';
                writeLog(`✅ Đã copy hàng loạt ${lines.length} hồ sơ.`);

                setTimeout(() => {
                    btn.innerHTML = oldHtml;
                    btn.style.background = '#10b981';
                }, 2500);
            }).catch(err => writeLog("⚠️ Lỗi copy: " + err));
        }

        // Chỉ đếm, KHÔNG ẩn/hiện dòng của bảng trang: ẩn rồi thì người dùng không có cách nào hiện lại ngoài F5.
        function applyFilters() {
            const elTotal = document.getElementById('stat-m-total');
            const elVisible = document.getElementById('stat-m-visible');
            if (elTotal) elTotal.textContent = state.allDossiers.length;
            if (elVisible) elVisible.textContent = dsIso().length;
        }

        function scanTable() {
            const btn = document.getElementById('btn-m-scan-now');
            if (btn) {
                btn.innerHTML = '<i class="fa fa-spinner fa-spin"></i>';
                btn.style.background = '#64748b';
            }

            // Quét ngay lập tức dữ liệu hiện tại trên màn hình
            setTimeout(() => {
                doScan();
                if (btn) {
                    btn.innerHTML = '<i class="fa fa-magic"></i>';
                    btn.style.background = '#0ea5e9';
                }
            }, 100);
        }

        function doScan() {
            const trs = document.querySelectorAll('tr[role="row"]');
            state.allDossiers = [];

            trs.forEach(tr => {
                if (tr.querySelector('th')) return;

                const col1 = tr.querySelector('.col-md-3:nth-child(1)');
                const maHoSoEl = col1 ? col1.querySelector('b') : null;
                const maHoSoFull = maHoSoEl ? maHoSoEl.textContent.trim() : '';

                let maHoSoRutGon = maHoSoFull;
                if (maHoSoFull) {
                    const parts = maHoSoFull.split('-');
                    if (parts.length >= 3) {
                        const datePart = parts[1];
                        const seqPart = parts[2];
                        if (datePart.length >= 2) maHoSoRutGon = datePart.slice(-2) + '-' + seqPart;
                    }
                    maHoSoRutGon = maHoSoRutGon.toUpperCase();
                }

                let loaiHoSo = '';
                if (col1) {
                    const titleDiv = col1.querySelector('div[title]');
                    const titleStr = titleDiv ? titleDiv.getAttribute('title').toLowerCase() : col1.textContent.toLowerCase();
                    if (titleStr.includes('xóa đăng ký thế chấp') || titleStr.includes('xóa đăng ký biện pháp bảo đảm')) loaiHoSo = 'XTC';
                    else if (titleStr.includes('đăng ký thế chấp') || titleStr.includes('đăng ký biện pháp bảo đảm')) loaiHoSo = 'TC';
                }

                let diaChi = '';
                if (col1) {
                    const mapMarker = col1.querySelector('.fa-map-marker');
                    if (mapMarker && mapMarker.parentNode) {
                        let fullAddr = mapMarker.parentNode.textContent.trim();
                        fullAddr = fullAddr.split('(')[0].trim();
                        fullAddr = fullAddr.replace(/xã |phường |thị trấn /gi, '').trim();
                        diaChi = fullAddr.toUpperCase();
                    }
                }

                const col3 = tr.querySelector('.col-md-3:nth-child(3)');
                const bBuoc = col3 ? col3.querySelector('b') : null;
                const isKetIso = !!bBuoc && bBuoc.textContent.toLowerCase().includes('kết iso');

                const col4 = tr.querySelector('.col-md-3:nth-child(4)');
                let nguoiNop = '';
                if (col4) {
                    const bElements = col4.querySelectorAll('b');
                    if (bElements.length > 0) nguoiNop = bElements[0].textContent.trim().toUpperCase();
                }

                if (maHoSoFull) {
                    const dossier = { maHoSo: maHoSoFull, maHoSoRutGon, loaiHoSo, diaChi, nguoiNop, isKetIso };
                    state.allDossiers.push(dossier);
                }
            });

            const iso = dsIso();
            writeLog(`✅ Tìm thấy ${state.allDossiers.length} hồ sơ, ${iso.length} hồ sơ Kết ISO.`);
            iso.forEach(d => writeLog(`  ▸ ${d.maHoSo}${d.nguoiNop ? ' · ' + d.nguoiNop : ''}`));
            applyFilters();
        }

        return {
            init: function () {
                document.getElementById('btn-m-scan-now').onclick = scanTable;

                const btnReload = document.getElementById('btn-m-reload-table');
                if (btnReload) {
                    btnReload.onclick = () => {
                        let btn = document.getElementById('btnTraCuuHoSoTiepNhan') || document.getElementById('btnTraCuu');
                        if (!btn) {
                            const searchIcon = document.querySelector('a i.fa-search, button i.fa-search');
                            if (searchIcon) btn = searchIcon.parentElement;
                        }

                        // Nếu vẫn không thấy, thử tìm trong các iframe (trường hợp VBDLIS dùng iframe)
                        if (!btn) {
                            for (let i = 0; i < window.frames.length; i++) {
                                try {
                                    let doc = window.frames[i].document;
                                    btn = doc.getElementById('btnTraCuuHoSoTiepNhan') || doc.getElementById('btnTraCuu');
                                    if (!btn) {
                                        const icon = doc.querySelector('a i.fa-search, button i.fa-search');
                                        if (icon) btn = icon.parentElement;
                                    }
                                    if (btn) break;
                                } catch (e) { }
                            }
                        }

                        if (btn) {
                            writeLog("🔄 Đang yêu cầu tải lại dữ liệu...");
                            btn.click();
                        } else {
                            writeLog("⚠️ Không tìm thấy nút tải lại trên trang (hoặc iframe)!");
                        }
                    };
                }

                const btnCopyAll = document.getElementById('btn-m-copy-all');
                if (btnCopyAll) btnCopyAll.onclick = copyAllVisible;
            }
        };
    })();

export { AlertModule };
