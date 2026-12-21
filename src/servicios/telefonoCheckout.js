// Validación de formato, no prueba de titularidad ni de existencia en WhatsApp.
// Acepta número argentino con código de área y formatos internacionales con +.
export function telefonoCheckoutValido(valor) {
    if (typeof valor !== 'string' || valor.length > 30) return false;
    const texto = valor.trim();
    if (!/^\+?[\d\s().-]+$/.test(texto)) return false;
    const digitos = texto.replace(/\D/g, '');
    if (/^(\d)\1+$/.test(digitos)) return false;
    if (texto.startsWith('+')) {
        if (digitos.startsWith('54')) return /^54(?:9)?[1-9]\d{9}$/.test(digitos);
        return /^[1-9]\d{9,14}$/.test(digitos);
    }
    // Formato nacional con código de área; admite también 0 y/o el prefijo móvil 15.
    return /^[1-9]\d{9}$/.test(digitos) ||
        /^0[1-9]\d{9}$/.test(digitos) ||
        /^(?:0)?[1-9]\d{1,3}15\d{6,8}$/.test(digitos) &&
        [12, 13].includes(digitos.length);
}
