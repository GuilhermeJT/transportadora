package com.guilhermejt.transportadora.integracao;

import com.fasterxml.jackson.databind.JsonNode;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

import static org.assertj.core.api.Assertions.assertThat;

@DisplayName("API /despesa")
class DespesaApiTest extends IntegracaoBase {

    private String despesa(String data, int motorista, int veiculo, String valor) {
        return """
            {"dataDespesa":"%s","veiculo":{"id":"%d"},"motorista":{"id":"%d"},"descricao":"TROCA DE PNEU",
             "empresa":{"id":"%d"},"nf":77,"valor":%s,"condicao":{"id":"%d"}}
            """.formatted(data, veiculo, motorista, empresa, valor, pendente);
    }

    private int criar(String data) {
        return criarEObterId("/despesa", despesa(data, itamar, caminhao, "1250.75"));
    }

    @Test
    void cadastraGuardandoOValorExato() {
        JsonNode d = buscar("/despesa/" + criar("2026-11-05"));
        assertThat(dinheiro(d, "valor")).isEqualByComparingTo("1250.75");
        assertThat(d.get("dataDespesa").asText()).isEqualTo("2026-11-05");
        assertThat(d.get("descricao").asText()).isEqualTo("TROCA DE PNEU");
        assertThat(d.at("/condicao/status").asText()).isEqualTo("PENDENTE");
    }

    @Test
    void editaSoOQueFoiEnviadoEAceitaZero() {
        int id = criar("2026-11-05");
        assertThat(put("/despesa/" + id, "{\"valor\":0,\"nf\":0,\"condicao\":{\"id\":%d}}".formatted(pago)).getStatusCode()).isEqualTo(HttpStatus.OK);
        JsonNode d = buscar("/despesa/" + id);
        assertThat(dinheiro(d, "valor")).isEqualByComparingTo("0");
        assertThat(d.get("nf").asInt()).isZero();
        assertThat(d.at("/condicao/status").asText()).isEqualTo("PAGO");
        assertThat(d.get("descricao").asText()).isEqualTo("TROCA DE PNEU");
    }

    @Test
    void exclui() {
        int id = criar("2026-11-05");
        assertThat(delete("/despesa/" + id).getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(quantidade("despesa_geral")).isZero();
    }

    @Test
    void filtraPorPeriodoMotoristaEPlaca() {
        criar("2026-10-31");
        criar("2026-11-30");
        criar("2026-11-01");
        criarEObterId("/despesa", despesa("2026-11-10", outroMotorista, outroCaminhao, "10"));
        String periodo = "/despesa/filtro?inicio=2026-11-01&fim=2026-11-30";

        assertThat(buscar(periodo).findValuesAsText("dataDespesa")).containsExactly("2026-11-01", "2026-11-10", "2026-11-30");
        assertThat(buscar(periodo + "&motorista=ITAM")).hasSize(2);
        assertThat(buscar(periodo + "&placa=abc-1")).hasSize(1);
    }

    @Test
    void recusaDadosInvalidosSemGravarNada() {
        assertThat(post("/despesa", despesa("05/11/2026", itamar, caminhao, "10")).getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
        assertThat(post("/despesa", despesa("2026-11-05", itamar, caminhao, "\"dez\"")).getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
        assertThat(post("/despesa", despesa("2026-11-05", 99999, caminhao, "10")).getStatusCode().isError()).isTrue();
        assertThat(get("/despesa/filtro").getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
        assertThat(quantidade("despesa_geral")).isZero();
    }
}
