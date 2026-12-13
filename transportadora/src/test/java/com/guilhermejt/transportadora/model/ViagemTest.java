package com.guilhermejt.transportadora.model;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;

import static org.assertj.core.api.Assertions.assertThat;

@DisplayName("Viagem: total = km x R$/km + pedágio - adiantamento")
class ViagemTest {

    private static BigDecimal total(String km, String valorPorKm, String pedagio, String adiantamento) {
        Viagem v = new Viagem();
        v.setKm(numero(km));
        v.setValorPorKm(numero(valorPorKm));
        v.setValorGastoPedagio(numero(pedagio));
        v.setAdiantamento(numero(adiantamento));
        v.calcularTotal();
        return v.getTotal();
    }

    private static BigDecimal numero(String valor) {
        return valor == null ? null : new BigDecimal(valor);
    }

    @Test
    void somaPedagioEDescontaAdiantamento() {
        assertThat(total("250", "8.50", "100.00", "300.00")).isEqualByComparingTo("1925.00");
    }

    @Test
    void aceitaKmQuebrado() {
        assertThat(total("250.5", "10.00", "0", "0")).isEqualByComparingTo("2505.00");
    }

    @Test
    void valoresNaoInformadosContamComoZero() {
        assertThat(total("100", "5.00", null, null)).isEqualByComparingTo("500.00");
        assertThat(total(null, "5.00", "30.00", null)).isEqualByComparingTo("30.00");
        assertThat(total(null, null, null, null)).isEqualByComparingTo("0");
    }

    @Test
    void adiantamentoMaiorQueOFreteDeixaTotalNegativo() {
        assertThat(total("10", "5.00", "0", "80.00")).isEqualByComparingTo("-30.00");
    }

    @Test
    void naoPerdeCentavos() {
        assertThat(total("3", "0.10", "0.20", "0")).isEqualByComparingTo("0.50");
    }
}
