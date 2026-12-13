package com.guilhermejt.transportadora.model;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;

import static org.assertj.core.api.Assertions.assertThat;

@DisplayName("Abastecimento: total = litros x valor unitário - desconto")
class AbastecimentoTest {

    private static Abastecimento abastecimento(String litros, String valorUni, String desconto) {
        Abastecimento a = new Abastecimento();
        a.setLitros(new BigDecimal(litros));
        a.setValorUni(new BigDecimal(valorUni));
        a.setDesconto(desconto == null ? null : new BigDecimal(desconto));
        return a;
    }

    @Test
    void descontaDoTotal() {
        Abastecimento a = abastecimento("100.50", "6.00", "3.00");
        a.calcularTotal();
        assertThat(a.getTotal()).isEqualByComparingTo("600.00");
    }

    @Test
    void semDescontoInformadoContaComoZero() {
        Abastecimento a = abastecimento("100", "6.78", null);
        a.calcularTotal();
        assertThat(a.getTotal()).isEqualByComparingTo("678.00");
    }
}
