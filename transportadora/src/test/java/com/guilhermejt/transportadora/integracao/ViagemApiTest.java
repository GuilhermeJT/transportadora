package com.guilhermejt.transportadora.integracao;

import com.fasterxml.jackson.databind.JsonNode;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

import static org.assertj.core.api.Assertions.assertThat;

@DisplayName("API /viagem")
class ViagemApiTest extends IntegracaoBase {

    private String viagem(String embarque, int motorista, int veiculo, String km) {
        return """
            {"responsavel":{"id":%d},"transportadora":{"id":%d},"motorista":{"id":%d},"veiculo":{"id":%d},
             "origem":{"id":%d},"destino":{"id":%d},"quantidadeAnimais":"38","dataEmbarque":"%s","dataDesembarque":"%s",
             "km":"%s","valorPorKm":"10.00","valorGastoPedagio":"100","adiantamento":"50","condicao":{"id":%d}}
            """.formatted(cliente, empresa, motorista, veiculo, origem, destino, embarque, embarque, km, pendente);
    }

    private String trocarResponsavel(String json, int responsavel) {
        return json.replace("\"responsavel\":{\"id\":%d}".formatted(cliente), "\"responsavel\":{\"id\":%d}".formatted(responsavel));
    }

    private int criar(String embarque) {
        return criarEObterId("/viagem", viagem(embarque, itamar, caminhao, "250"));
    }

    @Test
    void cadastraCalculandoOTotalEDevolveOsRelacionamentos() {
        int id = criar("05/11/2026");

        JsonNode v = buscar("/viagem/" + id);
        assertThat(dinheiro(v, "total")).isEqualByComparingTo("2550.00");
        assertThat(v.at("/motorista/nome").asText()).isEqualTo("ITAMAR");
        assertThat(v.at("/origem/nome_fazenda").asText()).isEqualTo("FAZENDA ORIGEM");
        assertThat(v.at("/origem/municipio/nome").asText()).isEqualTo("Anastácio");
        assertThat(v.get("dataEmbarque").asText()).isEqualTo("05/11/2026");
        assertThat(v.get("quantidadeAnimais").asInt()).isEqualTo(38);
    }

    @Test
    void aceitaKmQuebradoEGuardaNoBanco() {
        int id = criarEObterId("/viagem", viagem("05/11/2026", itamar, caminhao, "250.5"));

        JsonNode v = buscar("/viagem/" + id);
        assertThat(dinheiro(v, "km")).isEqualByComparingTo("250.5");
        assertThat(dinheiro(v, "total")).isEqualByComparingTo("2555.00");
    }

    @Test
    void ignoraTotalMandadoDeFora() {
        String json = viagem("05/11/2026", itamar, caminhao, "250").replaceFirst("\\{", "{\"total\":1,");
        int id = criarEObterId("/viagem", json);
        assertThat(dinheiro(buscar("/viagem/" + id), "total")).isEqualByComparingTo("2550.00");
    }

    @Test
    void editaSoOQueFoiEnviado() {
        int id = criar("05/11/2026");

        assertThat(put("/viagem/" + id, "{\"km\":100,\"condicao\":{\"id\":%d}}".formatted(pago)).getStatusCode()).isEqualTo(HttpStatus.OK);

        JsonNode v = buscar("/viagem/" + id);
        assertThat(dinheiro(v, "total")).isEqualByComparingTo("1050.00");
        assertThat(v.at("/condicao/status").asText()).isEqualTo("PAGO");
        assertThat(v.at("/motorista/nome").asText()).isEqualTo("ITAMAR");
        assertThat(v.get("dataEmbarque").asText()).isEqualTo("05/11/2026");
    }

    @Test
    void exclui() {
        int id = criar("05/11/2026");
        assertThat(delete("/viagem/" + id).getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(quantidade("viagem")).isZero();
        assertThat(get("/viagem/" + id).getStatusCode()).isEqualTo(HttpStatus.NOT_FOUND);
    }

    @Test
    void listaEmOrdemDeEmbarque() {
        criar("20/11/2026");
        criar("05/10/2026");
        criar("01/11/2026");
        assertThat(buscar("/viagem").findValuesAsText("dataEmbarque"))
                .containsExactly("05/10/2026", "01/11/2026", "20/11/2026");
    }

    @Test
    void filtroDoMesIncluiOPrimeiroEOUltimoDia() {
        criar("31/10/2026");
        criar("01/11/2026");
        criar("30/11/2026");
        criar("01/12/2026");
        assertThat(buscar("/viagem/filtro?inicio=2026-11-01&fim=2026-11-30").findValuesAsText("dataEmbarque"))
                .containsExactly("01/11/2026", "30/11/2026");
    }

    @Test
    void contaNoMesDoEmbarqueMesmoDesembarcandoNoOutro() {
        String json = viagem("30/11/2026", itamar, caminhao, "250")
                .replace("\"dataDesembarque\":\"30/11/2026\"", "\"dataDesembarque\":\"02/12/2026\"");
        criarEObterId("/viagem", json);
        assertThat(buscar("/viagem/filtro?inicio=2026-11-01&fim=2026-11-30")).hasSize(1);
        assertThat(buscar("/viagem/filtro?inicio=2026-12-01&fim=2026-12-31")).isEmpty();
    }

    @Test
    void filtraPorMotoristaEPlacaSemLigarParaMaiusculas() {
        criarEObterId("/viagem", viagem("05/11/2026", itamar, caminhao, "10"));
        criarEObterId("/viagem", viagem("06/11/2026", outroMotorista, outroCaminhao, "20"));
        String periodo = "/viagem/filtro?inicio=2026-11-01&fim=2026-11-30";

        assertThat(buscar(periodo)).hasSize(2);
        assertThat(buscar(periodo + "&motorista=itam").findValuesAsText("dataEmbarque")).containsExactly("05/11/2026");
        assertThat(buscar(periodo + "&placa=abc").findValuesAsText("dataEmbarque")).containsExactly("06/11/2026");
        assertThat(buscar(periodo + "&motorista=itam&placa=abc")).isEmpty();
    }

    @Test
    void filtraPorResponsavelJuntoComOsOutrosFiltros() {
        int caiman = criarEObterId("/usuario", "{\"nome\":\"CAIMAN\"}");
        criar("05/11/2026"); // CLIENTE BOI GORDO
        criarEObterId("/viagem", trocarResponsavel(viagem("06/11/2026", itamar, caminhao, "10"), caiman));
        criarEObterId("/viagem", trocarResponsavel(viagem("07/11/2026", outroMotorista, caminhao, "10"), caiman));
        criarEObterId("/viagem", trocarResponsavel(viagem("06/12/2026", itamar, caminhao, "10"), caiman));
        String periodo = "/viagem/filtro?inicio=2026-11-01&fim=2026-11-30";

        assertThat(buscar(periodo + "&responsavel=caim").findValuesAsText("dataEmbarque")).containsExactly("06/11/2026", "07/11/2026");
        assertThat(buscar(periodo + "&responsavel=caiman&motorista=itam").findValuesAsText("dataEmbarque")).containsExactly("06/11/2026");
        assertThat(buscar(periodo + "&responsavel=ninguem")).isEmpty();
        assertThat(buscar(periodo + "&responsavel=")).hasSize(3);
    }

    @Test
    void nomeCompletoDoResponsavelNaoMisturaComQuemTemONomeParecido() {
        int pedro = criarEObterId("/usuario", "{\"nome\":\"PEDRO \"}"); // há cadastros com espaço sobrando
        int pedroTadeu = criarEObterId("/usuario", "{\"nome\":\"PEDRO TADEU\"}");
        criarEObterId("/viagem", trocarResponsavel(viagem("06/11/2026", itamar, caminhao, "10"), pedro));
        criarEObterId("/viagem", trocarResponsavel(viagem("07/11/2026", itamar, caminhao, "10"), pedroTadeu));
        String filtro = "/viagem/filtro?inicio=2026-11-01&fim=2026-11-30&responsavel=";

        assertThat(buscar(filtro + "pedro").findValuesAsText("dataEmbarque")).containsExactly("06/11/2026");
        assertThat(buscar(filtro + "PEDRO TADEU").findValuesAsText("dataEmbarque")).containsExactly("07/11/2026");
        assertThat(buscar(filtro + "pedr").findValuesAsText("dataEmbarque")).containsExactly("06/11/2026", "07/11/2026");
    }

    @Test
    void viagemSemResponsavelContinuaNoFiltroQuandoNaoSeEscolheUm() {
        int id = criar("05/11/2026");
        banco.update("update viagem set responsavel = null where id = ?", id);
        assertThat(buscar("/viagem/filtro?inicio=2026-11-01&fim=2026-11-30")).hasSize(1);
        assertThat(buscar("/viagem/filtro?inicio=2026-11-01&fim=2026-11-30&responsavel=boi")).isEmpty();
    }

    @Test
    void recusaDadosInvalidosSemGravarNada() {
        assertThat(post("/viagem", viagem("2026-11-05", itamar, caminhao, "250")).getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
        assertThat(post("/viagem", viagem("31/02/x", itamar, caminhao, "250")).getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
        assertThat(post("/viagem", viagem("05/11/2026", itamar, caminhao, "abc")).getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
        assertThat(post("/viagem", "{ isso não é json").getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
        assertThat(post("/viagem", viagem("05/11/2026", 99999, caminhao, "250")).getStatusCode().isError()).isTrue();
        assertThat(quantidade("viagem")).isZero();
    }

    @Test
    void filtroSemDatasOuComDataInvalidaDa400() {
        assertThat(get("/viagem/filtro").getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
        assertThat(get("/viagem/filtro?inicio=2026-11-01").getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
        assertThat(get("/viagem/filtro?inicio=2026-13-45&fim=2026-11-30").getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
    }
}
