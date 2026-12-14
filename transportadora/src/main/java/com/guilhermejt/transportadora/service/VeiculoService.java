package com.guilhermejt.transportadora.service;

import com.guilhermejt.transportadora.exception.ConflitoException;
import com.guilhermejt.transportadora.exception.NaoEncontradoException;
import com.guilhermejt.transportadora.model.TipoVeiculo;
import com.guilhermejt.transportadora.model.Veiculo;
import com.guilhermejt.transportadora.repository.AbastecimentoRepository;
import com.guilhermejt.transportadora.repository.VeiculoRepository;
import com.guilhermejt.transportadora.repository.ViagemRepository;
import org.springframework.stereotype.Service;

import java.util.List;

@Service
public class VeiculoService {

    private final VeiculoRepository repository;
    private final ViagemRepository viagens;
    private final AbastecimentoRepository abastecimentos;

    public VeiculoService(VeiculoRepository repository, ViagemRepository viagens, AbastecimentoRepository abastecimentos) {
        this.repository = repository;
        this.viagens = viagens;
        this.abastecimentos = abastecimentos;
    }


    public void salvarVeiculo(Veiculo veiculo){
        veiculo.setPlaca(padronizarPlaca(veiculo.getPlaca()));
        recusarPlacaRepetida(veiculo.getPlaca(), null);
        repository.save(veiculo);
    }

    public List<Veiculo> getVeiculos(){
        return repository.findAll();
    }

    public Veiculo buscarVeiculo(Integer id){
        return repository.findById(id).orElseThrow(() -> new NaoEncontradoException("Veiculo não encontrado"));
    }

    public void excluirVeiculo(Integer id){
        repository.deleteById(id);
    }

    public void atualizarVeiculo(Integer id, Veiculo dadosNovos){
        Veiculo veiculo = repository.findById(id).orElseThrow(() -> new NaoEncontradoException("Veiculo não encontrado"));

        if(dadosNovos.getModelo() != null){
            veiculo.setModelo(dadosNovos.getModelo());
        }

        if(dadosNovos.getPlaca() != null){
            String placa = padronizarPlaca(dadosNovos.getPlaca());
            recusarPlacaRepetida(placa, id);
            veiculo.setPlaca(placa);
        }
        if(dadosNovos.getTipo() != null){
            if(dadosNovos.getTipo() == TipoVeiculo.CARRETA && (viagens.existsByVeiculoId(id) || abastecimentos.existsByVeiculoId(id))){
                throw new ConflitoException("Este veículo tem frete ou abastecimento lançado, então não pode virar carreta.");
            }
            veiculo.setTipo(dadosNovos.getTipo());
        }

        repository.save(veiculo);

    }

    // HSI0965, hsi-0965 e "HSI 0965" são a mesma placa: guarda sempre como HSI-0965
    private String padronizarPlaca(String placa){
        if(placa == null){
            return null;
        }
        String limpa = placa.toUpperCase().replaceAll("[^A-Z0-9]", "");
        return limpa.length() == 7 ? limpa.substring(0, 3) + "-" + limpa.substring(3) : placa.trim().toUpperCase();
    }

    private void recusarPlacaRepetida(String placa, Integer idDoProprio){
        boolean repetida = placa != null && repository.findAll().stream()
                .anyMatch(v -> !v.getId().equals(idDoProprio) && placa.equals(padronizarPlaca(v.getPlaca())));
        if(repetida){
            throw new ConflitoException("Já existe um veículo com a placa " + placa + ".");
        }
    }
}
