package com.guilhermejt.transportadora.service;

import com.guilhermejt.transportadora.model.*;
import com.guilhermejt.transportadora.repository.*;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
@DisplayName("Edição: só muda o que foi enviado e refaz o total")
class EdicaoParcialTest {

    @Mock ViagemRepository viagens;
    @Mock AbastecimentoRepository abastecimentos;
    @Mock DespesaRepository despesas;

    @InjectMocks ViagemService viagemService;
    @InjectMocks AbastecimentoService abastecimentoService;
    @InjectMocks DespesaService despesaService;

    @Test
    void viagemRecalculaTotalEPreservaOResto() {
        Pessoa itamar = Pessoa.builder().id(1).nome("ITAMAR").build();
        Viagem salva = Viagem.builder().id(7).motorista(itamar).dataEmbarque(LocalDate.of(2026, 11, 3))
                .km(new BigDecimal("100")).valorPorKm(new BigDecimal("8.00"))
                .valorGastoPedagio(new BigDecimal("50.00")).adiantamento(BigDecimal.ZERO)
                .total(new BigDecimal("850.00")).build();
        when(viagens.findById(7)).thenReturn(Optional.of(salva));
        when(viagens.save(any())).thenAnswer(i -> i.getArgument(0));

        Viagem r = viagemService.updateViagem(7, Viagem.builder().km(new BigDecimal("200.5")).build());

        assertThat(r.getTotal()).isEqualByComparingTo("1654.00");
        assertThat(r.getMotorista()).isSameAs(itamar);
        assertThat(r.getDataEmbarque()).isEqualTo(LocalDate.of(2026, 11, 3));
        assertThat(r.getValorPorKm()).isEqualByComparingTo("8.00");
    }

    @Test
    void viagemMantemOTotalQuandoNenhumValorMudou() {
        // caso real: R$/km digitado com mais casas (total 2500,00), mas guardado como 9,62
        Viagem salva = Viagem.builder().id(404).km(new BigDecimal("260.00")).valorPorKm(new BigDecimal("9.62"))
                .valorGastoPedagio(null).adiantamento(new BigDecimal("0.00"))
                .total(new BigDecimal("2500.00")).build();
        when(viagens.findById(404)).thenReturn(Optional.of(salva));
        when(viagens.save(any())).thenAnswer(i -> i.getArgument(0));

        // a tela manda todos os valores de volta, iguais, e só troca a condição
        Viagem r = viagemService.updateViagem(404, Viagem.builder().km(new BigDecimal("260")).valorPorKm(new BigDecimal("9.62"))
                .valorGastoPedagio(BigDecimal.ZERO).adiantamento(BigDecimal.ZERO)
                .condicao(Condicao.builder().id(1).build()).build());

        assertThat(r.getTotal()).isEqualByComparingTo("2500.00");
        assertThat(r.getCondicao().getId()).isEqualTo(1);
    }

    @Test
    void viagemRefazOTotalQuandoQualquerValorMuda() {
        when(viagens.save(any())).thenAnswer(i -> i.getArgument(0));
        assertThat(totalDepoisDe(Viagem.builder().km(new BigDecimal("261")).build())).isEqualByComparingTo("2510.82");
        assertThat(totalDepoisDe(Viagem.builder().valorPorKm(new BigDecimal("10")).build())).isEqualByComparingTo("2600.00");
        assertThat(totalDepoisDe(Viagem.builder().valorGastoPedagio(new BigDecimal("50")).build())).isEqualByComparingTo("2551.20");
        assertThat(totalDepoisDe(Viagem.builder().adiantamento(new BigDecimal("100")).build())).isEqualByComparingTo("2401.20");
    }

    private BigDecimal totalDepoisDe(Viagem edicao) {
        when(viagens.findById(404)).thenReturn(Optional.of(Viagem.builder().id(404).km(new BigDecimal("260.00"))
                .valorPorKm(new BigDecimal("9.62")).total(new BigDecimal("2500.00")).build()));
        return viagemService.updateViagem(404, edicao).getTotal();
    }

    @Test
    void abastecimentoRecalculaTotalEPreservaOResto() {
        Abastecimento salvo = Abastecimento.builder().id(3).nf(123).kmOdometro(1000.0)
                .litros(new BigDecimal("100")).valorUni(new BigDecimal("6.00"))
                .desconto(new BigDecimal("10.00")).total(new BigDecimal("590.00")).build();
        when(abastecimentos.findById(3)).thenReturn(Optional.of(salvo));
        when(abastecimentos.save(any())).thenAnswer(i -> i.getArgument(0));

        Abastecimento r = abastecimentoService.updateAbastecimento(3,
                Abastecimento.builder().desconto(BigDecimal.ZERO).build());

        assertThat(r.getTotal()).isEqualByComparingTo("600.00");
        assertThat(r.getNf()).isEqualTo(123);
        assertThat(r.getKmOdometro()).isEqualTo(1000.0);
    }

    @Test
    void despesaAceitaTrocarValorENfParaZero() {
        Despesa salva = Despesa.builder().id(5).descricao("PNEU").nf(40).valor(new BigDecimal("900.00")).build();
        when(despesas.findById(5)).thenReturn(Optional.of(salva));
        when(despesas.save(any())).thenAnswer(i -> i.getArgument(0));

        Despesa r = despesaService.updateDespesa(5, Despesa.builder().nf(0).valor(BigDecimal.ZERO).build());

        assertThat(r.getNf()).isZero();
        assertThat(r.getValor()).isEqualByComparingTo("0");
        assertThat(r.getDescricao()).isEqualTo("PNEU");
    }
}
