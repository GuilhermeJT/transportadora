package com.guilhermejt.transportadora.integracao;

import com.fasterxml.jackson.databind.JsonNode;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

import static org.assertj.core.api.Assertions.assertThat;

@DisplayName("API /abastecimento")
class AbastecimentoApiTest extends IntegracaoBase {

    private String abastecimento(String data, int veiculo, String kmOdometro, String desconto) {
        return """
            {"data":"%s","empresa":{"id":%d},"nf":4011,"veiculo":{"id":%d},"kmOdometro":%s,
             "litros":100.5,"valorUni":6.00,"desconto":%s,"condicao":{"id":%d}}
            """.formatted(data, empresa, veiculo, kmOdometro, desconto, pago);
    }

    private int criar(String data) {
        return criarEObterId("/abastecimento", abastecimento(data, caminhao, "1000", "3"));
    }

    @Test
    void cadastraCalculandoOTotal() {
        JsonNode a = buscar("/abastecimento/" + criar("05/11/2026"));
        assertThat(dinheiro(a, "total")).isEqualByComparingTo("600.00");
        assertThat(a.get("data").asText()).isEqualTo("05/11/2026");
        assertThat(a.get("kmOdometro").asDouble()).isEqualTo(1000.0);
        assertThat(a.at("/veiculo/placa").asText()).isEqualTo("HSI-0965");
    }

    @Test
    void mediaNaoExisteMais() {
        assertThat(buscar("/abastecimento/" + criar("05/11/2026")).has("media")).isFalse();
    }

    @Test
    void kmEhOpcionalMesmoComAbastecimentoAnterior() {
        criar("01/11/2026");
        int id = criarEObterId("/abastecimento", abastecimento("05/11/2026", caminhao, "null", "3"));
        assertThat(buscar("/abastecimento/" + id).get("kmOdometro").isNull()).isTrue();

        // e continua dando para editar depois
        assertThat(put("/abastecimento/" + id, "{\"litros\":200}").getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(dinheiro(buscar("/abastecimento/" + id), "total")).isEqualByComparingTo("1197.00");
    }

    @Test
    void descontoNaoInformadoContaComoZero() {
        int id = criarEObterId("/abastecimento", abastecimento("05/11/2026", caminhao, "1000", "null"));
        assertThat(dinheiro(buscar("/abastecimento/" + id), "total")).isEqualByComparingTo("603.00");
    }

    @Test
    void editaRecalculandoOTotalEPreservandoOResto() {
        int id = criar("05/11/2026");
        assertThat(put("/abastecimento/" + id, "{\"desconto\":0}").getStatusCode()).isEqualTo(HttpStatus.OK);
        JsonNode a = buscar("/abastecimento/" + id);
        assertThat(dinheiro(a, "total")).isEqualByComparingTo("603.00");
        assertThat(a.get("nf").asInt()).isEqualTo(4011);
        assertThat(a.at("/empresa/nomeEmpresa").asText()).isEqualTo("POSTO TESTE");
    }

    @Test
    void exclui() {
        int id = criar("05/11/2026");
        assertThat(delete("/abastecimento/" + id).getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(quantidade("abastecimento")).isZero();
    }

    @Test
    void filtraPorPeriodoEPlaca() {
        criar("31/10/2026");
        criar("30/11/2026");
        criar("01/11/2026");
        criarEObterId("/abastecimento", abastecimento("15/11/2026", outroCaminhao, "1", "0"));
        String periodo = "/abastecimento/filtro?inicio=2026-11-01&fim=2026-11-30";

        assertThat(buscar(periodo).findValuesAsText("data")).containsExactly("01/11/2026", "15/11/2026", "30/11/2026");
        assertThat(buscar(periodo + "&placa=hsi").findValuesAsText("data")).containsExactly("01/11/2026", "30/11/2026");
    }

    @Test
    void recusaDadosInvalidosSemGravarNada() {
        String bom = abastecimento("05/11/2026", caminhao, "1000", "3");
        assertThat(post("/abastecimento", bom.replace("05/11/2026", "2026-11-05")).getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
        assertThat(post("/abastecimento", bom.replace("100.5", "\"muito\"")).getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
        assertThat(post("/abastecimento", bom.replace("100.5", "null")).getStatusCode().isError()).isTrue();
        assertThat(post("/abastecimento", abastecimento("05/11/2026", 99999, "1", "0")).getStatusCode().isError()).isTrue();
        assertThat(get("/abastecimento/filtro").getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
        assertThat(quantidade("abastecimento")).isZero();
    }
}
